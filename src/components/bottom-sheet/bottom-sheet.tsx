import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Keyboard,
  type LayoutChangeEvent,
  Platform,
  Pressable,
  type ScrollViewProps,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  type AnimatedRef,
  Easing,
  ReduceMotion,
  type SharedValue,
  scrollTo,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useResolveClassNames } from "uniwind";
import { useReducedMotionPreference } from "../../hooks/use-reduced-motion";
import { CrossGlyph } from "../../primitives/agent-icons";
import { Overlay } from "../../primitives/overlay";

/** Rising, settling on a snap point and following a flick: firm, no rebound. */
const SPRING_SHEET = {
  stiffness: 380,
  damping: 40,
  mass: 0.8,
  reduceMotion: ReduceMotion.System,
} as const;
/** Closing from a tap or the back button: quick, and accelerating away. */
const CLOSE = {
  duration: 220,
  easing: Easing.bezier(0.32, 0, 0.67, 0),
  reduceMotion: ReduceMotion.System,
} as const;
const FADE = { duration: 160 } as const;
/** Paint below the screen edge, so a spring or a pull up never shows a gap. */
const OVERDRAW = 120;
/** How far ahead a flick carries the sheet when picking where it lands, in seconds. */
const PROJECT = 0.12;
/** The space kept above the sheet's tallest snap point, below `topInset`. */
const TOP_GAP = 8;
const OFFSCREEN = 100_000;
/** A floating sheet's gap from the sides and the bottom inset. */
const FLOAT_GAP = 8;
/** A floating sheet's corners, all four. */
const FLOAT_RADIUS = 32;

export type BottomSheetSnapPoint = number | `${number}%`;

export type BottomSheetLabels = {
  /** The backdrop, read as a button that closes the sheet. Default: "Close". */
  close: string;
  /** The grabber at the top, which expands and collapses the sheet. Default: "Sheet grabber". */
  handle: string;
};

export const bottomSheetLabels: BottomSheetLabels = {
  close: "Close",
  handle: "Sheet grabber",
};

export type BottomSheetProps = {
  /** Whether the sheet is open. */
  open: boolean;
  /** Called when a swipe, a tap on the backdrop, the back button or a close control asks to close. */
  onClose: () => void;
  /**
   * Heights the sheet rests at, smallest first: points, or a percentage of
   * the window such as `"50%"`. Omit to fit the content, up to the full
   * height under `topInset`.
   */
  snapPoints?: BottomSheetSnapPoint[];
  /** The snap point it opens at, by index. Default: 0. */
  initialSnap?: number;
  /** Called with the snap point's index each time the sheet settles on one. */
  onSnapChange?: (index: number) => void;
  /** Space kept clear above the sheet, such as the top safe-area inset. Default: 0. */
  topInset?: number;
  /** The bottom safe-area inset, kept below the content or the footer. Default: 0. */
  bottomInset?: number;
  /**
   * Floats the sheet as a card: inset from the sides and above `bottomInset`,
   * with all four corners rounded, instead of resting on the bottom edge.
   * Default: false.
   */
  floating?: boolean;
  /** Whether a swipe down, a tap on the backdrop or the back button closes it. Default: true. */
  dismissible?: boolean;
  /** Pinned to the bottom of the visible sheet at every snap point, and above the keyboard. */
  footer?: ReactNode;
  /** Read by screen readers when the sheet opens. */
  accessibilityLabel?: string;
  /** Classes for the sheet's surface. */
  className?: string;
  /** Translated strings. */
  labels?: Partial<BottomSheetLabels>;
  /** Opens, snaps and closes without movement, independently of the system preference. */
  disableAnimation?: boolean;
  children: ReactNode;
};

type SheetContextValue = {
  close: () => void;
  snapTo: (index: number) => void;
  closeLabel: string;
  scrollRef: AnimatedRef<Animated.ScrollView>;
  scrollOffset: SharedValue<number>;
  hasScroll: SharedValue<boolean>;
  /** While true the list is held at `lockAt`: the sheet owns the drag. */
  locked: SharedValue<boolean>;
  lockAt: SharedValue<number>;
  /** Whether the sheet rests at its tallest point, where the list may scroll. */
  expanded: () => boolean;
  scrollGesture: ReturnType<typeof Gesture.Native>;
  bodyPadding: number;
};

const SheetContext = createContext<SheetContextValue | null>(null);

function useSheetContext(component: string) {
  const context = useContext(SheetContext);
  if (!context)
    throw new Error(`${component} must be used inside <BottomSheet>.`);
  return context;
}

/** Closes the sheet or moves it to a snap point from anything inside it. */
export function useBottomSheet() {
  const { close, snapTo } = useSheetContext("useBottomSheet");
  return { close, snapTo };
}

function resolveHeights(
  points: BottomSheetSnapPoint[],
  windowHeight: number,
  max: number,
) {
  const heights = points.map((point) =>
    typeof point === "number"
      ? point
      : (Number.parseFloat(point) / 100) * windowHeight,
  );
  return [...new Set(heights.map((h) => Math.round(Math.min(max, h))))]
    .filter((h) => h > 0)
    .sort((a, b) => a - b);
}

/**
 * A sheet that rises from the bottom edge, rests at snap points or at the
 * height of its content, and follows your finger. Drag it down to close.
 * Inside it, `BottomSheetScrollView` scrolls once the sheet is fully open
 * and hands the drag back to the sheet when scrolled to the top.
 */
export function BottomSheet({
  open,
  onClose,
  snapPoints,
  initialSnap = 0,
  onSnapChange,
  topInset = 0,
  bottomInset = 0,
  floating = false,
  dismissible = true,
  footer,
  accessibilityLabel,
  className = "",
  labels,
  disableAnimation = false,
  children,
}: BottomSheetProps) {
  const reducedMotion = useReducedMotionPreference();
  const reduce = reducedMotion || disableAnimation;
  const text = { ...bottomSheetLabels, ...labels };
  const window = useWindowDimensions();
  // How far a floating sheet's bottom edge sits above the screen's.
  const lifted = floating ? bottomInset + FLOAT_GAP : 0;
  const maxHeight = Math.max(0, window.height - topInset - TOP_GAP - lifted);
  const fit = !snapPoints || snapPoints.length === 0;
  const snapKey = snapPoints?.join("|") ?? "";
  // snapKey stands in for the array.
  const heights = useMemo(
    () =>
      fit ? [] : resolveHeights(snapPoints ?? [], window.height, maxHeight),
    [fit, snapKey, window.height, maxHeight],
  );

  // Stay mounted through the close.
  const [present, setPresent] = useState(open);
  if (open && !present) setPresent(true);
  const closing = present && !open;

  // The laid-out height: the tallest snap point, or the content's height.
  const [sheetHeight, setSheetHeight] = useState(0);
  const [footerHeight, setFooterHeight] = useState(0);

  // translateY of the sheet: 0 is its tallest point, `closed` is just off screen.
  const y = useSharedValue(OFFSCREEN);
  // The offset the sheet rests at or is heading to, so a drag that starts while
  // it settles already knows where it is.
  const resting = useSharedValue(OFFSCREEN);
  const shown = useSharedValue(0);
  const lift = useSharedValue(0);
  const offsets = useSharedValue<number[]>([]);
  const closed = useSharedValue(0);
  const scrollOffset = useSharedValue(0);
  const hasScroll = useSharedValue(false);
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const current = useRef(-1);

  const snapHeights = fit ? (sheetHeight ? [sheetHeight] : []) : heights;
  const height = fit ? sheetHeight : (heights[heights.length - 1] ?? 0);
  const snapSignature = snapHeights.join("|");
  // Each snap point as an offset from the tallest, smallest sheet first.
  useEffect(() => {
    offsets.value = snapHeights.map((h) => height - h);
    closed.value = height + lifted;
  }, [closed, height, lifted, offsets, snapSignature]);

  const onSnapChangeRef = useRef(onSnapChange);
  onSnapChangeRef.current = onSnapChange;
  const settle = useCallback((index: number) => {
    if (index === current.current) return;
    current.current = index;
    onSnapChangeRef.current?.(index);
  }, []);

  const hide = useCallback(() => {
    setPresent(false);
    setSheetHeight(0);
    setFooterHeight(0);
    current.current = -1;
    y.value = OFFSCREEN;
    resting.value = OFFSCREEN;
    shown.value = 0;
    scrollOffset.value = 0;
  }, [scrollOffset, shown, y]);

  const close = useCallback(() => {
    if (open) onClose();
  }, [onClose, open]);

  const ready = present && height > 0;
  const openIndex = Math.min(
    Math.max(0, initialSnap),
    Math.max(0, snapHeights.length - 1),
  );

  // Open once measured; close on the way out.
  // Runs on open and close, not on each resize.
  useEffect(() => {
    if (!ready) return;
    if (open) {
      const target = height - (snapHeights[openIndex] ?? height);
      if (reduce) {
        resting.value = target;
        y.value = target;
        shown.value = withTiming(1, FADE);
      } else {
        shown.value = 1;
        resting.value = target;
        if (y.value >= OFFSCREEN) y.value = height + lifted;
        y.value = withSpring(target, SPRING_SHEET);
      }
      settle(openIndex);
      return;
    }
    if (reduce) {
      shown.value = withTiming(0, FADE, (done) => {
        if (done) scheduleOnRN(hide);
      });
    } else if (y.value < closed.value - 1) {
      resting.value = closed.value;
      y.value = withTiming(closed.value, CLOSE, (done) => {
        if (done) scheduleOnRN(hide);
      });
    } else {
      // A flick already carried it off.
      hide();
    }
  }, [open, ready]);

  const snapTo = useCallback(
    (index: number) => {
      if (!open || snapHeights.length === 0) return;
      const i = Math.min(Math.max(0, index), snapHeights.length - 1);
      const target = height - (snapHeights[i] ?? height);
      resting.value = target;
      y.value = reduce
        ? withTiming(target, FADE)
        : withSpring(target, SPRING_SHEET);
      settle(i);
    },
    [height, open, reduce, settle, snapHeights, y],
  );

  // Fit mode: when the content grows or shrinks while open, keep the top edge
  // where it was for this frame, then glide it to the new height.
  const measured = useRef(0);
  measured.current = sheetHeight;
  const onSheetLayout = useCallback(
    (event: LayoutChangeEvent) => {
      if (!fit) return;
      const next = Math.round(event.nativeEvent.layout.height);
      const previous = measured.current;
      if (next === previous) return;
      if (previous && open && y.value < OFFSCREEN) {
        y.value = y.value + (next - previous);
        resting.value = 0;
        y.value = reduce ? 0 : withSpring(0, SPRING_SHEET);
      }
      measured.current = next;
      setSheetHeight(next);
    },
    [fit, open, reduce, y],
  );

  // Lift above the keyboard, keeping the top edge under `topInset`.
  useEffect(() => {
    if (!present) return;
    const ios = Platform.OS === "ios";
    const move = (to: number, duration?: number) => {
      lift.value = withTiming(to, {
        duration: reduce ? 0 : duration || 250,
        easing: Easing.out(Easing.cubic),
      });
    };
    const show = Keyboard.addListener(
      ios ? "keyboardWillShow" : "keyboardDidShow",
      (e) =>
        move(
          Math.max(0, e.endCoordinates.height - bottomInset + 8),
          e.duration,
        ),
    );
    const hideKeyboard = Keyboard.addListener(
      ios ? "keyboardWillHide" : "keyboardDidHide",
      (e) => move(0, e.duration),
    );
    return () => {
      show.remove();
      hideKeyboard.remove();
      lift.value = 0;
    };
  }, [bottomInset, lift, present, reduce]);

  const scrollGesture = useMemo(() => Gesture.Native(), []);

  // The drag. Below the tallest point the sheet takes every drag and holds
  // the inner list still; at the tallest point the list scrolls, and a pull
  // down from its top moves the sheet instead.
  const start = useSharedValue(0);
  const anchor = useSharedValue(0);
  const lockAt = useSharedValue(0);
  const locked = useSharedValue(false);
  const moving = useSharedValue(false);
  const expanded = useCallback(() => {
    "worklet";
    const list = offsets.value;
    return (
      list.length > 0 && resting.value <= (list[list.length - 1] ?? 0) + 0.5
    );
  }, [offsets, resting]);
  const pan = Gesture.Pan()
    .enabled(open)
    .activeOffsetY([-8, 8])
    .failOffsetX([-16, 16])
    .simultaneousWithExternalGesture(scrollGesture)
    .onStart(() => {
      start.value = y.value;
      moving.value = false;
      anchor.value = 0;
      locked.value = hasScroll.value && !expanded();
      lockAt.value = scrollOffset.value;
    })
    .onUpdate((event) => {
      const list = offsets.value;
      if (list.length === 0) return;
      const top = list[list.length - 1] ?? 0;
      if (!moving.value) {
        if (hasScroll.value && !locked.value) {
          // Expanded: leave the gesture to the list until it's at its top
          // and pulled down, then hold it there and move the sheet.
          if (event.translationY <= 0 || scrollOffset.value > 0.5) return;
          locked.value = true;
          lockAt.value = 0;
        }
        moving.value = true;
        anchor.value = event.translationY;
      }
      if (locked.value) scrollTo(scrollRef, 0, lockAt.value, false);
      const next = start.value + event.translationY - anchor.value;
      const floor = dismissible ? closed.value : (list[0] ?? 0);
      y.value =
        next < top
          ? top - Math.sqrt(top - next) * 3
          : next > floor
            ? floor + Math.sqrt(next - floor) * 3
            : next;
    })
    .onEnd((event) => {
      if (!moving.value) return;
      moving.value = false;
      const list = offsets.value;
      const velocity = event.velocityY;
      const projected = y.value + velocity * PROJECT;
      const lowest = list[0] ?? 0;
      if (dismissible && projected > lowest + (closed.value - lowest) / 2) {
        resting.value = closed.value;
        y.value = withSpring(
          closed.value,
          { ...SPRING_SHEET, velocity, overshootClamping: true },
          (done) => {
            if (done) scheduleOnRN(close);
          },
        );
        return;
      }
      let index = 0;
      for (let i = 1; i < list.length; i++) {
        if (
          Math.abs((list[i] ?? 0) - projected) <
          Math.abs((list[index] ?? 0) - projected)
        )
          index = i;
      }
      resting.value = list[index] ?? 0;
      y.value = withSpring(list[index] ?? 0, { ...SPRING_SHEET, velocity });
      scheduleOnRN(settle, index);
    });

  const scrimStyle = useAnimatedStyle(() => {
    const list = offsets.value;
    const lowest = list[0] ?? 0;
    const span = Math.max(1, closed.value - lowest);
    const p = Math.min(1, Math.max(0, (closed.value - y.value) / span));
    return { opacity: p * shown.value };
  });
  const windowHeight = window.height;
  // Rise with the keyboard, but never past the top inset.
  const raise = useDerivedValue(() => {
    const room = Math.max(
      0,
      windowHeight - height - lifted + y.value - topInset,
    );
    return Math.min(lift.value, room);
  }, [height, lifted, topInset, windowHeight]);
  const sheetStyle = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ translateY: y.value - raise.value }],
  }));
  // The footer stays on the visible bottom edge, and takes whatever lift the
  // sheet couldn't, overlapping the content above it to stay over the keyboard.
  const footerStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -Math.max(0, y.value) - (lift.value - raise.value) },
    ],
  }));

  // A floating sheet already sits above the inset.
  const edgePadding = floating ? 0 : bottomInset;
  const bodyPadding = footer ? footerHeight : edgePadding;
  const context = useMemo<SheetContextValue>(
    () => ({
      close,
      snapTo,
      closeLabel: text.close,
      scrollRef,
      scrollOffset,
      hasScroll,
      locked,
      lockAt,
      expanded,
      scrollGesture,
      bodyPadding,
    }),
    [
      bodyPadding,
      close,
      expanded,
      hasScroll,
      locked,
      lockAt,
      scrollGesture,
      scrollOffset,
      scrollRef,
      snapTo,
      text.close,
    ],
  );

  if (!present) return null;

  const expandable = snapHeights.length > 1;

  return (
    <Overlay onRequestClose={() => (dismissible ? close() : undefined)}>
      <View
        style={StyleSheet.absoluteFill}
        pointerEvents={closing ? "none" : "box-none"}
        accessibilityElementsHidden={closing}
        importantForAccessibility={closing ? "no-hide-descendants" : "auto"}
      >
        <Animated.View
          style={[StyleSheet.absoluteFill, scrimStyle]}
          className="bg-black/30"
        >
          <Pressable
            accessibilityLabel={text.close}
            accessibilityRole="button"
            style={StyleSheet.absoluteFill}
            onPress={dismissible ? close : undefined}
          />
        </Animated.View>
        <GestureDetector gesture={pan}>
          <Animated.View
            accessibilityViewIsModal
            accessibilityLabel={accessibilityLabel}
            onAccessibilityEscape={dismissible ? close : undefined}
            onLayout={onSheetLayout}
            style={[
              styles.sheet,
              floating && {
                left: FLOAT_GAP,
                right: FLOAT_GAP,
                bottom: lifted,
                borderRadius: FLOAT_RADIUS,
              },
              fit ? { maxHeight } : { height },
              sheetStyle,
            ]}
            className={`${floating ? "border" : "border-x border-t"} border-border bg-background ${className}`}
          >
            <SheetContext.Provider value={context}>
              <View
                accessible
                accessibilityRole="adjustable"
                accessibilityLabel={text.handle}
                accessibilityActions={
                  expandable
                    ? [{ name: "increment" }, { name: "decrement" }]
                    : undefined
                }
                onAccessibilityAction={({ nativeEvent }) => {
                  const at = Math.max(0, current.current);
                  if (nativeEvent.actionName === "increment") snapTo(at + 1);
                  if (nativeEvent.actionName === "decrement") snapTo(at - 1);
                }}
                className="items-center pt-2.5 pb-2"
              >
                <View className="h-1.5 w-10 rounded-full bg-border-strong" />
              </View>
              <View
                style={[
                  fit ? styles.fitBody : styles.body,
                  { paddingBottom: bodyPadding },
                ]}
              >
                {children}
              </View>
            </SheetContext.Provider>
            {footer ? (
              <Animated.View
                onLayout={(e) =>
                  setFooterHeight(Math.round(e.nativeEvent.layout.height))
                }
                style={[
                  styles.footer,
                  floating
                    ? {
                        paddingBottom: 12,
                        borderBottomLeftRadius: FLOAT_RADIUS,
                        borderBottomRightRadius: FLOAT_RADIUS,
                      }
                    : { paddingBottom: edgePadding },
                  footerStyle,
                ]}
                className="border-t border-border bg-background px-4 pt-3"
              >
                {footer}
              </Animated.View>
            ) : null}
            {floating ? null : (
              <View
                pointerEvents="none"
                style={styles.overdraw}
                className="border-x border-border bg-background"
              />
            )}
          </Animated.View>
        </GestureDetector>
      </View>
    </Overlay>
  );
}

export type BottomSheetScrollViewProps = Omit<
  ScrollViewProps,
  "onScroll" | "scrollEventThrottle"
>;

/**
 * A scroll view that shares its drag with the sheet: it scrolls once the
 * sheet is at its tallest point, and a pull down from the top moves the
 * sheet. Use it for any sheet content that can be taller than the sheet.
 */
export function BottomSheetScrollView({
  children,
  ...props
}: BottomSheetScrollViewProps) {
  const {
    scrollRef,
    scrollOffset,
    hasScroll,
    locked,
    lockAt,
    expanded,
    scrollGesture,
  } = useSheetContext("BottomSheetScrollView");

  useEffect(() => {
    hasScroll.value = true;
    return () => {
      hasScroll.value = false;
    };
  }, [hasScroll]);

  const onScroll = useAnimatedScrollHandler({
    // Each drag decides afresh: the list scrolls only with the sheet at its
    // tallest point. Otherwise it's held in place, through any momentum too.
    onBeginDrag: (event) => {
      locked.value = !expanded();
      lockAt.value = event.contentOffset.y;
    },
    onScroll: (event) => {
      if (locked.value) {
        if (Math.abs(event.contentOffset.y - lockAt.value) > 0.5) {
          scrollTo(scrollRef, 0, lockAt.value, false);
        }
        scrollOffset.value = lockAt.value;
        return;
      }
      scrollOffset.value = event.contentOffset.y;
    },
  });

  return (
    <GestureDetector gesture={scrollGesture}>
      <Animated.ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        {...props}
      >
        {children}
      </Animated.ScrollView>
    </GestureDetector>
  );
}

export type BottomSheetHeaderProps = {
  /** The sheet's title. */
  title: string;
  /** A line under the title. */
  description?: string;
  /** Shows a close button at the end of the row. Default: true. */
  showClose?: boolean;
  className?: string;
};

/** A title row for the top of a sheet, with an optional close button. */
export function BottomSheetHeader({
  title,
  description,
  showClose = true,
  className = "",
}: BottomSheetHeaderProps) {
  const { close, closeLabel } = useSheetContext("BottomSheetHeader");
  const { color: muted } = useResolveClassNames("text-muted");

  return (
    <View className={`flex-row items-start gap-3 px-5 pt-1 pb-3 ${className}`}>
      <View className="flex-1 gap-0.5">
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          className="text-[17px] font-semibold text-foreground"
        >
          {title}
        </Text>
        {description ? (
          <Text className="text-sm text-muted">{description}</Text>
        ) : null}
      </View>
      {showClose ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
          hitSlop={6}
          onPress={close}
          className="h-8 w-8 items-center justify-center rounded-full bg-foreground/5 active:bg-foreground/10"
        >
          <CrossGlyph size={14} color={muted} strokeWidth={2.4} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderCurve: "continuous",
  },
  body: { flex: 1, overflow: "hidden" },
  fitBody: { flexShrink: 1, overflow: "hidden" },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0 },
  overdraw: {
    position: "absolute",
    left: -StyleSheet.hairlineWidth,
    right: -StyleSheet.hairlineWidth,
    top: "100%",
    height: OVERDRAW,
  },
});
