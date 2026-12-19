import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  type AccessibilityActionEvent,
  AccessibilityInfo,
  Pressable,
  Text,
  View,
  type ViewProps,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  cancelAnimation,
  Extrapolation,
  interpolate,
  ReduceMotion,
  type SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { scheduleOnRN } from "react-native-worklets";
import { useResolveClassNames } from "uniwind";
import { usePressScale } from "../../hooks/use-press-scale";
import { useReducedMotionPreference } from "../../hooks/use-reduced-motion";
import {
  type IconProps,
  type IconSource,
  renderIcon,
} from "../../primitives/render-icon";
import { EASE_OUT, SPRING_LAYOUT } from "../../styles/motion";

export type SwipeDirection = "left" | "right";

export type SwipeDeckItem = {
  /** Unique key for the card, also used in `value`. */
  id: string;
  /** Spoken name of the card, used in announcements such as "Liked {label}". */
  label: string;
};

export type SwipeDeckDecision = { id: string; direction: SwipeDirection };

export type SwipeDeckLabels = {
  deck: string;
  /** `{label}`, `{index}` and `{count}` are filled in. */
  card: string;
  left: string;
  right: string;
  undo: string;
  swipedLeft: string;
  swipedRight: string;
  restored: string;
  empty: string;
};

export const swipeDeckLabels: SwipeDeckLabels = {
  deck: "Card deck",
  card: "{label}, card {index} of {count}",
  left: "Pass",
  right: "Like",
  undo: "Undo",
  swipedLeft: "Passed on {label}",
  swipedRight: "Liked {label}",
  restored: "Brought back {label}",
  empty: "No more cards",
};

export type SwipeDeckProps<T extends SwipeDeckItem> = Omit<
  ViewProps,
  "children"
> & {
  /** Every card, top of the deck first. Swiped cards stay in the list and are skipped. */
  items: T[];
  /** The card's content. Fills the card frame. */
  renderCard: (item: T) => ReactNode;
  /** Swipes made so far, oldest first, for controlled use. */
  value?: SwipeDeckDecision[];
  /** Swipes already made when uncontrolled. Defaults to none. */
  defaultValue?: SwipeDeckDecision[];
  /** Called with every swipe so far after a swipe or an undo. */
  onValueChange?: (value: SwipeDeckDecision[]) => void;
  /** Called when a card is swiped away. */
  onSwipe?: (item: T, direction: SwipeDirection) => void;
  /** Called when undo brings a card back, with the side it had left by. */
  onUndo?: (item: T, direction: SwipeDirection) => void;
  /**
   * Called as a drag crosses the swipe point either way, the moment for a
   * haptic. `direction` is where releasing would send the card, or null.
   */
  onThresholdChange?: (direction: SwipeDirection | null) => void;
  /** Drag distance that swipes a card on release, in points. A fast flick needs less. Defaults to 110. */
  threshold?: number;
  /** Cards drawn in the stack, the top card included. Defaults to 3. */
  visible?: number;
  /** Width over height of each card. Defaults to 3/4. */
  aspectRatio?: number;
  /** Shows the pass, undo and like buttons under the deck. Defaults to true. */
  controls?: boolean;
  /** Icon for the pass button. A component given `{ size, color }`, or an element. */
  leftIcon?: IconSource;
  /** Icon for the like button. */
  rightIcon?: IconSource;
  /** Shown once every card is swiped. Defaults to the `empty` label. */
  empty?: ReactNode;
  /** Moves cards without springs or tilt, independently of the system preference. */
  disableAnimation?: boolean;
  labels?: Partial<SwipeDeckLabels>;
  className?: string;
  /** Classes merged onto each card frame. */
  cardClassName?: string;
};

type Exit = { direction: SwipeDirection; vx: number; vy: number };

const NONE: SwipeDeckDecision[] = [];
// Each card behind the top one sits this much smaller and lower, so its
// bottom edge peeks out under the card in front.
const DEPTH_SCALE = 0.05;
const DEPTH_OFFSET = 12;
// Tilt follows the drag, about 7 degrees per 100 points, up to a cap.
const ROTATE_PER_PT = 0.07;
const MAX_ROTATE = 20;
// A flick counts once it is this fast (pt/s) and has moved this far (pt).
const FLICK_VELOCITY = 600;
const FLICK_DISTANCE = 30;
// A thrown card keeps its release speed on a soft, overdamped spring aimed
// past the edge, and fades out before it could settle.
const FLING = {
  stiffness: 180,
  damping: 30,
  mass: 0.6,
  reduceMotion: ReduceMotion.Never,
};
const EXIT_HOLD = 140;
const EXIT_FADE = { duration: 160, easing: EASE_OUT };
const STAMP_FADE = { duration: 150, easing: EASE_OUT };
// An undone card starts this many widths out, beyond the deck's edge.
const OFFSCREEN = 1.4;
// The card body is elastic: tilt and shear trail on an underdamped spring,
// so it wobbles when the finger stops or turns.
const WOBBLE = { stiffness: 260, damping: 12, mass: 0.6 };
const SHEAR_SPEED = 1800;
const MAX_SHEAR = 7;
// A card let go early, or undone, springs home and overshoots once.
const SPRING_BACK = { stiffness: 320, damping: 16, mass: 0.8 };
// Vertical drag rubber-bands and never travels more than this.
const MAX_LIFT = 90;
// Tops the 44-point undo button up to a 48-point touch area.
const HIT_SLOP = { top: 2, bottom: 2, left: 2, right: 2 };

function rubber(value: number) {
  "worklet";
  return (
    Math.sign(value) *
    MAX_LIFT *
    (1 - 1 / (1 + (Math.abs(value) * 0.55) / MAX_LIFT))
  );
}

function clamp(value: number, min: number, max: number) {
  "worklet";
  return Math.min(max, Math.max(min, value));
}

function fill(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

/**
 * A stack of cards to swipe left or right. The top card follows the finger
 * and tilts around where it was grabbed; past the threshold, or on a flick,
 * it flies off with the release speed while the cards behind lean forward
 * and settle. Undo brings the last card back from the side it left.
 */
export function SwipeDeck<T extends SwipeDeckItem>({
  items,
  renderCard,
  value,
  defaultValue = NONE,
  onValueChange,
  onSwipe,
  onUndo,
  onThresholdChange,
  threshold = 110,
  visible = 3,
  aspectRatio = 3 / 4,
  controls = true,
  leftIcon,
  rightIcon,
  empty,
  disableAnimation = false,
  labels,
  className = "",
  cardClassName = "",
  accessibilityLabel,
  ...props
}: SwipeDeckProps<T>) {
  const text = { ...swipeDeckLabels, ...labels };
  const reducedMotion = useReducedMotionPreference();
  const animate = !reducedMotion && !disableAnimation;

  const [internal, setInternal] = useState(defaultValue);
  const decisions = value ?? internal;
  // Swipes land before the next render; handlers read the latest from here.
  const latest = useRef(decisions);
  latest.current = decisions;

  const exits = useRef(new Map<string, Exit>());
  const [leaving, setLeaving] = useState<string[]>([]);
  const [restoring, setRestoring] = useState<SwipeDeckDecision | null>(null);
  // Cards that mount after the first render fade in at the back.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  // How far the top card has been dragged toward a swipe, 0 to 1. The cards
  // behind move forward by it.
  const progress = useSharedValue(0);
  const width = useSharedValue(0);
  const height = useSharedValue(0);
  const advanced = useRef(false);

  // Cards read the lean in their own layout effects first, to start their
  // glide from where they are drawn; then it resets for the new top card.
  useLayoutEffect(() => {
    if (!advanced.current) return;
    advanced.current = false;
    progress.value = 0;
  });

  const commit = (next: SwipeDeckDecision[]) => {
    latest.current = next;
    if (value === undefined) setInternal(next);
    onValueChange?.(next);
  };

  const swipe = (direction: SwipeDirection, vx = 0, vy = 0) => {
    const current = latest.current;
    const decided = new Set(current.map((decision) => decision.id));
    const top = items.find((item) => !decided.has(item.id));
    if (!top) return;
    exits.current.set(top.id, { direction, vx, vy });
    advanced.current = true;
    setLeaving((ids) => [...ids.filter((id) => id !== top.id), top.id]);
    setRestoring(null);
    commit([...current, { id: top.id, direction }]);
    AccessibilityInfo.announceForAccessibility(
      fill(direction === "left" ? text.swipedLeft : text.swipedRight, {
        label: top.label,
      }),
    );
    onSwipe?.(top, direction);
  };

  const undo = () => {
    const current = latest.current;
    const last = current.at(-1);
    if (!last) return;
    exits.current.delete(last.id);
    setLeaving((ids) => ids.filter((id) => id !== last.id));
    setRestoring(last);
    commit(current.slice(0, -1));
    const item = items.find((candidate) => candidate.id === last.id);
    if (item) {
      AccessibilityInfo.announceForAccessibility(
        fill(text.restored, { label: item.label }),
      );
      onUndo?.(item, last.direction);
    }
  };

  const exited = (id: string) => {
    exits.current.delete(id);
    setLeaving((ids) => ids.filter((candidate) => candidate !== id));
  };

  const arm = (sign: number) =>
    onThresholdChange?.(sign > 0 ? "right" : sign < 0 ? "left" : null);

  const decided = new Set(decisions.map((decision) => decision.id));
  const remaining = items.filter((item) => !decided.has(item.id));
  const shown = remaining.slice(0, Math.max(1, visible));
  const shownIds = new Set(shown.map((item) => item.id));
  const flying = leaving
    .filter((id) => !shownIds.has(id))
    .map((id) => items.find((item) => item.id === id))
    .filter((item): item is T => item !== undefined);
  const top = shown[0];
  const canUndo = decisions.length > 0;

  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    const name = event.nativeEvent.actionName;
    if (name === "left" || name === "right") swipe(name);
    else if (name === "undo") undo();
  };

  const cardProps = {
    progress,
    width,
    height,
    threshold,
    animate,
    onRelease: swipe,
    onExited: exited,
    onArm: arm,
    leftLabel: text.left,
    rightLabel: text.right,
    className: cardClassName,
  };

  return (
    <View
      accessibilityLabel={accessibilityLabel ?? text.deck}
      className={`w-full ${className}`}
      {...props}
    >
      <View
        style={{ paddingBottom: (Math.max(1, visible) - 1) * DEPTH_OFFSET }}
      >
        <View
          className="w-full"
          style={{ aspectRatio }}
          onLayout={(event) => {
            width.value = event.nativeEvent.layout.width;
            height.value = event.nativeEvent.layout.height;
          }}
        >
          <View
            accessibilityElementsHidden={top !== undefined}
            importantForAccessibility={
              top !== undefined ? "no-hide-descendants" : "auto"
            }
            className="absolute inset-0 items-center justify-center rounded-2xl border border-dashed border-border p-6"
          >
            {empty ?? (
              <Text className="text-center text-sm text-muted">
                {text.empty}
              </Text>
            )}
          </View>
          {/* One keyed list, back of the stack first so later siblings draw on
              top. A swiped card moves to the end of it and keeps its state. */}
          {[
            ...shown
              .map((item, depth) => (
                <DeckCard
                  key={item.id}
                  id={item.id}
                  depth={depth}
                  fadeIn={ready}
                  enterFrom={
                    restoring?.id === item.id ? restoring.direction : undefined
                  }
                  accessibilityLabel={
                    depth === 0
                      ? fill(text.card, {
                          label: item.label,
                          index: decisions.length + 1,
                          count: items.length,
                        })
                      : undefined
                  }
                  accessibilityActions={
                    depth === 0
                      ? [
                          { name: "right", label: text.right },
                          { name: "left", label: text.left },
                          ...(canUndo
                            ? [{ name: "undo", label: text.undo }]
                            : []),
                        ]
                      : undefined
                  }
                  onAccessibilityAction={onAccessibilityAction}
                  {...cardProps}
                >
                  {renderCard(item)}
                </DeckCard>
              ))
              .reverse(),
            ...flying.map((item) => (
              <DeckCard
                key={item.id}
                id={item.id}
                depth={0}
                exit={exits.current.get(item.id)}
                fadeIn={false}
                {...cardProps}
              >
                {renderCard(item)}
              </DeckCard>
            )),
          ]}
        </View>
      </View>

      {controls ? (
        <View className="mt-5 flex-row items-center justify-center gap-4">
          <DeckButton
            label={text.left}
            size={56}
            tone="destructive"
            disabled={!top}
            animate={animate}
            onPress={() => swipe("left")}
            icon={leftIcon ?? PassIcon}
          />
          <DeckButton
            label={text.undo}
            size={44}
            tone="muted"
            disabled={!canUndo}
            animate={animate}
            onPress={undo}
            icon={UndoIcon}
          />
          <DeckButton
            label={text.right}
            size={56}
            tone="success"
            disabled={!top}
            animate={animate}
            onPress={() => swipe("right")}
            icon={rightIcon ?? LikeIcon}
          />
        </View>
      ) : null}
    </View>
  );
}

type DeckCardProps = {
  id: string;
  depth: number;
  exit?: Exit;
  enterFrom?: SwipeDirection;
  fadeIn: boolean;
  progress: SharedValue<number>;
  width: SharedValue<number>;
  height: SharedValue<number>;
  threshold: number;
  animate: boolean;
  onRelease: (direction: SwipeDirection, vx: number, vy: number) => void;
  onExited: (id: string) => void;
  onArm: (sign: number) => void;
  accessibilityLabel?: string;
  accessibilityActions?: { name: string; label: string }[];
  onAccessibilityAction?: (event: AccessibilityActionEvent) => void;
  leftLabel: string;
  rightLabel: string;
  className: string;
  children: ReactNode;
};

function DeckCard({
  id,
  depth,
  exit,
  enterFrom,
  fadeIn,
  progress,
  width,
  height,
  threshold,
  animate,
  onRelease,
  onExited,
  onArm,
  accessibilityLabel,
  accessibilityActions,
  onAccessibilityAction,
  leftLabel,
  rightLabel,
  className,
  children,
}: DeckCardProps) {
  const isTop = depth === 0 && !exit;
  const entering = enterFrom !== undefined && animate;

  const x = useSharedValue(
    entering ? (enterFrom === "right" ? 1 : -1) * width.value * OFFSCREEN : 0,
  );
  const y = useSharedValue(0);
  const rotate = useSharedValue(0);
  const skew = useSharedValue(0);
  const opacity = useSharedValue(enterFrom !== undefined || fadeIn ? 0 : 1);
  const slot = useSharedValue(depth);
  const active = useSharedValue(isTop);
  // +1 when grabbed on the top half, -1 on the bottom, so the card swings
  // around the finger like a held card.
  const grab = useSharedValue(1);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const armed = useSharedValue(0);
  // Stamps show while a finger or a throw moves the card, not while it
  // springs home, where the overshoot would flash the opposite stamp.
  const stamps = useSharedValue(0);

  useLayoutEffect(() => {
    active.value = isTop;
  });

  // A card moving up or down the stack glides from where it is drawn now,
  // the drag's lean included, so nothing jumps a slot.
  const previousDepth = useRef(depth);
  useLayoutEffect(() => {
    const from = previousDepth.current;
    previousDepth.current = depth;
    if (from === depth || exit) return;
    if (!animate) {
      slot.value = depth;
      return;
    }
    slot.value = Math.max(0, slot.value - progress.value);
    slot.value = withSpring(depth, SPRING_LAYOUT);
  }, [depth]);

  // Entrance, once: an undone card flies back in from its side, a card
  // joining the back of the stack fades in.
  useEffect(() => {
    if (entering) {
      x.value = withSpring(0, SPRING_BACK);
      opacity.value = withTiming(1, { duration: 260, easing: EASE_OUT });
    } else if (opacity.value === 0) {
      opacity.value = withTiming(1, {
        duration: 200,
        easing: EASE_OUT,
        reduceMotion: ReduceMotion.Never,
      });
    }
  }, []);

  // Exit: a swiped card is thrown along its release speed and fades. Undo
  // before it finishes brings the same card straight back.
  const wasLeaving = useRef(false);
  useEffect(() => {
    if (!exit) {
      if (!wasLeaving.current) return;
      wasLeaving.current = false;
      stamps.value = withTiming(0, STAMP_FADE);
      x.value = animate ? withSpring(0, SPRING_BACK) : 0;
      y.value = animate ? withSpring(0, SPRING_BACK) : 0;
      opacity.value = withTiming(1, { duration: 200, easing: EASE_OUT });
      return;
    }
    wasLeaving.current = true;
    stamps.value = 1;
    const done = (finished?: boolean) => {
      "worklet";
      if (finished) scheduleOnRN(onExited, id);
    };
    if (!animate) {
      opacity.value = withTiming(
        0,
        { duration: 150, easing: EASE_OUT, reduceMotion: ReduceMotion.Never },
        done,
      );
      return;
    }
    const sign = exit.direction === "right" ? 1 : -1;
    const span = width.value || 300;
    // A button press has no release speed: throw at a flick's speed with a
    // little lift, as a flicked card would leave.
    x.value = withSpring(sign * span * 2, {
      ...FLING,
      velocity: exit.vx || sign * 900,
    });
    y.value = withSpring(y.value + (exit.vy ? exit.vy * 0.12 : -span * 0.25), {
      ...FLING,
      velocity: exit.vy,
    });
    skew.value = withSpring(0, WOBBLE);
    opacity.value = withDelay(EXIT_HOLD, withTiming(0, EXIT_FADE, done));
  }, [exit]);

  // The top card drives the lean of the cards behind, and its tilt trails x
  // on an elastic spring, whether a finger, a release or a throw moves it.
  useAnimatedReaction(
    () => x.value,
    (current) => {
      if (active.value) {
        progress.value = Math.min(1, Math.abs(current) / threshold);
      }
      if (!animate) return;
      rotate.value = withSpring(
        clamp(current * ROTATE_PER_PT * grab.value, -MAX_ROTATE, MAX_ROTATE),
        WOBBLE,
      );
    },
  );

  const pan = Gesture.Pan()
    .enabled(isTop)
    // Sideways intent claims the card; vertical intent leaves the page scroll alone.
    .activeOffsetX([-10, 10])
    .failOffsetY([-14, 14])
    .onBegin((event) => {
      grab.value = event.y < height.value / 2 ? 1 : -1;
    })
    .onStart(() => {
      cancelAnimation(x);
      cancelAnimation(y);
      startX.value = x.value;
      startY.value = y.value;
      armed.value = 0;
      cancelAnimation(stamps);
      stamps.value = 1;
    })
    .onUpdate((event) => {
      x.value = startX.value + event.translationX;
      y.value = startY.value + event.translationY;
      if (animate) {
        const pull = clamp(event.velocityX / SHEAR_SPEED, -1, 1);
        skew.value = withSpring(-pull * MAX_SHEAR * grab.value, WOBBLE);
      }
      const sign = x.value > threshold ? 1 : x.value < -threshold ? -1 : 0;
      if (sign !== armed.value) {
        armed.value = sign;
        scheduleOnRN(onArm, sign);
      }
    })
    .onEnd((event) => {
      const dx = x.value;
      const vx = event.velocityX;
      const direction: SwipeDirection | null =
        dx > threshold || (vx > FLICK_VELOCITY && dx > FLICK_DISTANCE)
          ? "right"
          : dx < -threshold || (vx < -FLICK_VELOCITY && dx < -FLICK_DISTANCE)
            ? "left"
            : null;
      if (direction) {
        scheduleOnRN(onRelease, direction, vx, event.velocityY);
        return;
      }
      if (armed.value !== 0) {
        armed.value = 0;
        scheduleOnRN(onArm, 0);
      }
      stamps.value = withTiming(0, STAMP_FADE);
      skew.value = animate ? withSpring(0, WOBBLE) : 0;
      if (!animate) {
        x.value = 0;
        y.value = 0;
        return;
      }
      x.value = withSpring(0, { ...SPRING_BACK, velocity: vx });
      y.value = withSpring(0, { ...SPRING_BACK, velocity: event.velocityY });
    });

  const stackStyle = useAnimatedStyle(() => {
    const effective = Math.max(0, slot.value - progress.value);
    return {
      transform: [
        { translateY: effective * DEPTH_OFFSET },
        { scale: 1 - effective * DEPTH_SCALE },
      ],
    };
  });

  const cardStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateX: x.value },
      { translateY: rubber(y.value) },
      { rotate: `${rotate.value}deg` },
      { skewX: `${skew.value}deg` },
    ],
  }));

  const rightStampStyle = useAnimatedStyle(() => ({
    opacity:
      stamps.value *
      interpolate(
        x.value,
        [threshold * 0.25, threshold],
        [0, 1],
        Extrapolation.CLAMP,
      ),
  }));
  const leftStampStyle = useAnimatedStyle(() => ({
    opacity:
      stamps.value *
      interpolate(
        x.value,
        [-threshold, -threshold * 0.25],
        [1, 0],
        Extrapolation.CLAMP,
      ),
  }));

  return (
    <Animated.View
      pointerEvents={isTop ? "auto" : "none"}
      accessibilityElementsHidden={!isTop}
      importantForAccessibility={isTop ? "auto" : "no-hide-descendants"}
      className="absolute inset-0"
      style={[{ transformOrigin: "bottom" }, stackStyle]}
    >
      <GestureDetector gesture={pan}>
        <Animated.View
          accessible={isTop}
          accessibilityLabel={accessibilityLabel}
          accessibilityActions={accessibilityActions}
          onAccessibilityAction={onAccessibilityAction}
          className={`flex-1 overflow-hidden rounded-2xl border border-border bg-surface ${className}`}
          style={cardStyle}
        >
          {children}
          <Animated.View
            pointerEvents="none"
            className="absolute top-4 left-4 rounded-full border-2 border-success bg-background px-2.5 py-0.5"
            style={[{ transform: [{ rotate: "-12deg" }] }, rightStampStyle]}
          >
            <Text className="text-xs font-semibold tracking-wide text-success uppercase">
              {rightLabel}
            </Text>
          </Animated.View>
          <Animated.View
            pointerEvents="none"
            className="absolute top-4 right-4 rounded-full border-2 border-destructive bg-background px-2.5 py-0.5"
            style={[{ transform: [{ rotate: "12deg" }] }, leftStampStyle]}
          >
            <Text className="text-xs font-semibold tracking-wide text-destructive uppercase">
              {leftLabel}
            </Text>
          </Animated.View>
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
}

function DeckButton({
  label,
  size,
  tone,
  disabled,
  animate,
  onPress,
  icon,
}: {
  label: string;
  size: number;
  tone: "destructive" | "success" | "muted";
  disabled: boolean;
  animate: boolean;
  onPress: () => void;
  icon: IconSource;
}) {
  const press = usePressScale(animate && !disabled, 0.9);
  const { color } = useResolveClassNames(TONE[tone]);
  return (
    <Animated.View style={press.style}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        disabled={disabled}
        hitSlop={size < 48 ? HIT_SLOP : undefined}
        onPress={onPress}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        className={`items-center justify-center rounded-full border border-border bg-background ${disabled ? "opacity-40" : ""}`}
        style={{ width: size, height: size }}
      >
        {renderIcon(icon, { size: size < 48 ? 18 : 22, color })}
      </Pressable>
    </Animated.View>
  );
}

// Full class names, so the style scanner sees them.
const TONE = {
  destructive: "text-destructive",
  success: "text-success",
  muted: "text-muted",
} as const;

function StrokeIcon({
  size,
  color,
  paths,
}: IconProps & {
  paths: string[];
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {paths.map((d) => (
        <Path
          key={d}
          d={d}
          stroke={color}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  );
}

const PassIcon = ({ size, color }: IconProps) => (
  <StrokeIcon size={size} color={color} paths={["M18 6 6 18", "m6 6 12 12"]} />
);
const LikeIcon = ({ size, color }: IconProps) => (
  <StrokeIcon
    size={size}
    color={color}
    paths={[
      "M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z",
    ]}
  />
);
const UndoIcon = ({ size, color }: IconProps) => (
  <StrokeIcon
    size={size}
    color={color}
    paths={["M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8", "M3 3v5h5"]}
  />
);
