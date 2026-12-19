import { type ReactNode, useCallback, useEffect, useState } from "react";
import {
  type AccessibilityActionEvent,
  StyleSheet,
  Text,
  View,
  type ViewProps,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { scheduleOnRN } from "react-native-worklets";
import { useReducedMotionPreference } from "../../hooks/use-reduced-motion";
import { EASE_IN_OUT, SPRING_GLIDE, SPRING_PRESS } from "../../styles/motion";

export type BeforeAfterLabels = {
  /** Spoken name of the slider. */
  label: string;
  before: string;
  after: string;
  /** `{value}` is the share of the frame showing the before layer. */
  valueText: string;
};

export const beforeAfterLabels: BeforeAfterLabels = {
  label: "Before and after comparison",
  before: "Before",
  after: "After",
  valueText: "{value}% before",
};

export type BeforeAfterProps = Omit<ViewProps, "children"> & {
  /** Drawn left of the divider, usually an image filling the frame. */
  before: ReactNode;
  /** Drawn right of the divider, usually the same image after the change. */
  after: ReactNode;
  /** Divider position as a percent of the width, 0 to 100 (controlled). */
  value?: number;
  /** Starting position when uncontrolled. Defaults to 50. */
  defaultValue?: number;
  /** Called with each whole percent the divider passes, and on every other change. */
  onValueChange?: (value: number) => void;
  /** Called when a drag or tap lets go, with the final position. */
  onSlidingComplete?: (value: number) => void;
  /** Called as a drag picks up the divider. Hook a light haptic here. */
  onGrab?: () => void;
  /** Called when a drag pushes the divider into either end. Hook a haptic here. */
  onEdge?: (edge: "start" | "end") => void;
  /** Width over height of the frame. Defaults to 3/2. */
  aspectRatio?: number;
  /** Shows the Before and After chips in the top corners. Defaults to true. */
  showLabels?: boolean;
  /** Sweeps the divider once after mounting, to show it moves. Defaults to true. */
  hint?: boolean;
  disabled?: boolean;
  /** Moves without springs, independently of the system preference. */
  disableAnimation?: boolean;
  labels?: Partial<BeforeAfterLabels>;
  className?: string;
};

// How far the divider moves for one VoiceOver or TalkBack swipe.
const A11Y_STEP = 5;
// The handle's touch radius: grabbing inside it keeps the grab point.
const HANDLE_RADIUS = 28;
// How far and how long the first sweep goes.
const HINT_REACH = 10;
// Late enough to play after a screen push settles.
const HINT_DELAY = 800;
const HINT_LEG = 520;
// Movement before a touch counts as a sideways drag or a scroll.
const DRAG_SLOP = 6;
const SCROLL_SLOP = 10;
const HANDLE_SIZE = 40;
// How far each chevron moves out while the handle is held.
const CHEVRON_SPLIT = 2.5;
// The handle stays this far inside the frame when the line reaches an edge.
const HANDLE_INSET = 6;

/** Where the handle sits for a divider at `x`: kept whole inside the frame. */
const handleCenter = (x: number, width: number) => {
  "worklet";
  const edge = HANDLE_SIZE / 2 + HANDLE_INSET;
  return width > edge * 2 ? Math.min(width - edge, Math.max(edge, x)) : x;
};

const clamp = (value: number) => {
  "worklet";
  return Math.min(100, Math.max(0, value));
};

function fill(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

/**
 * Two layers split by a divider you drag. Grab the handle or anywhere on the
 * frame, or tap to glide the divider there. A vertical swipe still scrolls.
 */
export function BeforeAfter({
  before,
  after,
  value,
  defaultValue = 50,
  onValueChange,
  onSlidingComplete,
  onGrab,
  onEdge,
  aspectRatio = 3 / 2,
  showLabels = true,
  hint = true,
  disabled = false,
  disableAnimation = false,
  labels,
  className = "",
  style,
  onLayout,
  ...props
}: BeforeAfterProps) {
  const text = { ...beforeAfterLabels, ...labels };
  const reducedMotion = useReducedMotionPreference();
  const reduce = reducedMotion || disableAnimation;
  const [internal, setInternal] = useState(() => clamp(defaultValue));
  const controlled = value !== undefined;
  const current = clamp(controlled ? value : internal);

  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const width = useSharedValue(0);
  // Where the divider is drawn, as a percent. It runs ahead of `current`
  // during a drag and during the hint sweep.
  const position = useSharedValue(current);
  const dragging = useSharedValue(false);
  const held = useSharedValue(0);
  const grabOffset = useSharedValue(0);
  // Where the finger touched down, in the frame.
  const downX = useSharedValue(0);
  // The last whole percent reported, so a drag notifies once per percent.
  const reported = useSharedValue(Math.round(current));
  const atEdge = useSharedValue(false);
  const hinting = useSharedValue(false);

  const commit = useCallback(
    (next: number) => {
      if (!controlled) setInternal(next);
      onValueChange?.(next);
    },
    [controlled, onValueChange],
  );
  const complete = useCallback(
    (next: number) => {
      if (!controlled) setInternal(next);
      if (next !== current) onValueChange?.(next);
      onSlidingComplete?.(next);
    },
    [controlled, current, onSlidingComplete, onValueChange],
  );

  // A new value from outside glides the divider there, unless a finger has it.
  useEffect(() => {
    if (dragging.value || hinting.value) return;
    if (Math.abs(position.value - current) < 0.01) return;
    position.value = reduce ? current : withSpring(current, SPRING_GLIDE);
    reported.value = Math.round(current);
  }, [current, dragging, hinting, position, reduce, reported]);

  // The sweep moves only the drawing, never the value, so screen readers hear
  // nothing and a controlled parent sees no change.
  useEffect(() => {
    if (!hint || reduce || disabled || frame.width === 0) return;
    const from = position.value;
    hinting.value = true;
    const leg = { duration: HINT_LEG, easing: EASE_IN_OUT };
    position.value = withDelay(
      HINT_DELAY,
      withSequence(
        withTiming(Math.min(100, from + HINT_REACH), leg),
        withTiming(Math.max(0, from - HINT_REACH), {
          ...leg,
          duration: HINT_LEG * 1.4,
        }),
        withTiming(from, leg, () => {
          hinting.value = false;
        }),
      ),
    );
    return () => {
      if (!hinting.value) return;
      cancelAnimation(position);
      hinting.value = false;
      position.value = from;
    };
  }, [frame.width > 0]);

  // Any touch ends the sweep where the value says the divider is.
  const stopHint = () => {
    "worklet";
    if (!hinting.value) return;
    cancelAnimation(position);
    hinting.value = false;
    position.value = reported.value;
  };

  const pan = Gesture.Pan()
    .enabled(!disabled)
    .activeOffsetX([-DRAG_SLOP, DRAG_SLOP])
    .failOffsetY([-SCROLL_SLOP, SCROLL_SLOP])
    .onBegin((event) => {
      stopHint();
      downX.value = event.x;
    })
    .onStart(() => {
      stopHint();
      cancelAnimation(position);
      dragging.value = true;
      held.value = reduce ? 1 : withSpring(1, SPRING_PRESS);
      // Where the finger first landed, and whether that was on the handle.
      const startX = downX.value;
      const divider = (position.value / 100) * width.value;
      const handle = handleCenter(divider, width.value);
      // On the handle, the divider keeps its distance from the finger.
      grabOffset.value =
        Math.abs(startX - handle) <= HANDLE_RADIUS ? startX - divider : 0;
      atEdge.value = position.value <= 0 || position.value >= 100;
      if (onGrab) scheduleOnRN(onGrab);
    })
    .onUpdate((event) => {
      if (width.value === 0) return;
      const next = clamp(((event.x - grabOffset.value) / width.value) * 100);
      position.value = next;
      const whole = Math.round(next);
      if (whole !== reported.value) {
        reported.value = whole;
        scheduleOnRN(commit, whole);
      }
      const edge = next <= 0 || next >= 100;
      if (edge && !atEdge.value && onEdge) {
        scheduleOnRN(onEdge, next <= 0 ? "start" : "end");
      }
      atEdge.value = edge;
    })
    .onFinalize(() => {
      if (!dragging.value) return;
      dragging.value = false;
      held.value = reduce ? 0 : withSpring(0, SPRING_PRESS);
      const final = Math.round(position.value * 100) / 100;
      reported.value = Math.round(final);
      scheduleOnRN(complete, final);
    });

  // A tap glides the divider to the finger.
  const tap = Gesture.Tap()
    .enabled(!disabled)
    .maxDistance(DRAG_SLOP)
    .onBegin(() => {
      stopHint();
    })
    .onEnd((event) => {
      if (width.value === 0) return;
      const next = Math.round(clamp((event.x / width.value) * 100) * 100) / 100;
      position.value = reduce ? next : withSpring(next, SPRING_GLIDE);
      reported.value = Math.round(next);
      scheduleOnRN(complete, next);
    });

  const gesture = Gesture.Race(pan, tap);

  // The before layer is clipped by sliding its frame left and its content
  // back right by the same amount, so the cut needs no layout per frame and
  // the two layers stay aligned at every position.
  const clipStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: ((position.value - 100) / 100) * width.value }],
  }));
  const unclipStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: ((100 - position.value) / 100) * width.value }],
  }));
  const dividerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (position.value / 100) * width.value }],
  }));
  const lineStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: 1 + held.value * 0.75 }],
  }));
  const handleStyle = useAnimatedStyle(() => {
    const x = (position.value / 100) * width.value;
    return {
      transform: [
        { translateX: handleCenter(x, width.value) - x },
        { scale: 1 + held.value * 0.08 },
      ],
    };
  });
  const leftChevron = useAnimatedStyle(() => ({
    transform: [{ translateX: -held.value * CHEVRON_SPLIT }],
  }));
  const rightChevron = useAnimatedStyle(() => ({
    transform: [{ translateX: held.value * CHEVRON_SPLIT }],
  }));
  // Each chip fades as the divider comes near, so neither is cut in half.
  const beforeChip = useAnimatedStyle(() => ({
    opacity: interpolate(position.value, [8, 24], [0, 1], "clamp"),
  }));
  const afterChip = useAnimatedStyle(() => ({
    opacity: interpolate(position.value, [76, 92], [1, 0], "clamp"),
  }));

  const adjust = (event: AccessibilityActionEvent) => {
    if (disabled) return;
    const name = event.nativeEvent.actionName;
    const step =
      name === "increment" ? A11Y_STEP : name === "decrement" ? -A11Y_STEP : 0;
    if (!step) return;
    const next = clamp(Math.round(current) + step);
    if (next === current) return;
    position.value = reduce ? next : withSpring(next, SPRING_GLIDE);
    reported.value = next;
    commit(next);
  };

  const shown = Math.round(current);

  return (
    <GestureDetector gesture={gesture}>
      <View
        {...props}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={text.label}
        accessibilityState={{ disabled }}
        accessibilityValue={{
          min: 0,
          max: 100,
          now: shown,
          text: fill(text.valueText, { value: shown }),
        }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={adjust}
        onLayout={(event) => {
          const { width: w, height: h } = event.nativeEvent.layout;
          width.value = w;
          setFrame({ width: w, height: h });
          onLayout?.(event);
        }}
        className={`w-full overflow-hidden rounded-2xl bg-surface ${disabled ? "opacity-60" : ""} ${className}`}
        style={[{ aspectRatio }, style]}
      >
        <View style={StyleSheet.absoluteFill}>{after}</View>
        <Animated.View style={[styles.clip, clipStyle]}>
          <Animated.View
            style={[
              styles.layer,
              { width: frame.width, height: frame.height },
              unclipStyle,
            ]}
          >
            {before}
          </Animated.View>
        </Animated.View>

        {showLabels ? (
          <>
            <Animated.View
              pointerEvents="none"
              style={[styles.chip, styles.chipStart, beforeChip]}
            >
              <Text
                className="rounded-full bg-black/45 px-2.5 py-1 text-xs font-medium text-white"
                style={styles.chipText}
              >
                {text.before}
              </Text>
            </Animated.View>
            <Animated.View
              pointerEvents="none"
              style={[styles.chip, styles.chipEnd, afterChip]}
            >
              <Text
                className="rounded-full bg-black/45 px-2.5 py-1 text-xs font-medium text-white"
                style={styles.chipText}
              >
                {text.after}
              </Text>
            </Animated.View>
          </>
        ) : null}

        <Animated.View
          pointerEvents="none"
          style={[styles.divider, dividerStyle]}
        >
          <Animated.View style={[styles.line, lineStyle]} />
          <Animated.View style={[styles.handle, handleStyle]}>
            <Animated.View style={leftChevron}>
              <Chevron direction="left" />
            </Animated.View>
            <Animated.View style={rightChevron}>
              <Chevron direction="right" />
            </Animated.View>
          </Animated.View>
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

function Chevron({ direction }: { direction: "left" | "right" }) {
  return (
    <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
      <Path
        d={direction === "left" ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"}
        stroke="#171717"
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  clip: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: "hidden",
  },
  layer: { position: "absolute", left: 0, top: 0 },
  chip: { position: "absolute", top: 12 },
  chipStart: { left: 12 },
  chipEnd: { right: 12 },
  chipText: { overflow: "hidden" },
  // Zero wide at the divider, so its children center on it.
  divider: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  line: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: "#fff",
    // A faint dark edge keeps the line visible over white.
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(0,0,0,0.14)",
  },
  handle: {
    width: HANDLE_SIZE,
    height: HANDLE_SIZE,
    borderRadius: HANDLE_SIZE / 2,
    backgroundColor: "#fff",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(0,0,0,0.12)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: -2,
  },
});
