import { type Ref, useCallback, useEffect, useMemo, useState } from "react";
import {
  type AccessibilityActionEvent,
  StyleSheet,
  Text,
  View,
  type ViewInstance,
  type ViewProps,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  cancelAnimation,
  Easing,
  type SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useReducedMotionPreference } from "../../hooks/use-reduced-motion";
import { EASE_OUT } from "../../styles/motion";

export type WheelPickerOption = string | { label: string; value: string };

export type WheelPickerProps = Omit<ViewProps, "children"> & {
  /** Rows on the wheel, as strings or label and value pairs. */
  options: WheelPickerOption[];
  /** The selected value, for controlled use. */
  value?: string;
  /** The initial value when uncontrolled. Defaults to the first option. */
  defaultValue?: string;
  /**
   * Called with the new value each time another row reaches the center,
   * including mid-drag, so a haptic tick here lands on every row.
   */
  onValueChange?: (value: string) => void;
  /** Called once the wheel comes to rest, with the value it settled on. */
  onValueCommit?: (value: string) => void;
  /** Rows visible through the window, odd. More rows flatten the curve. Defaults to 7. */
  visibleCount?: number;
  /** Row height in points. Defaults to 36. */
  itemHeight?: number;
  /** Text alignment of the rows. Defaults to "center". */
  align?: "left" | "center" | "right";
  /** Draws the band behind the selected row. Turn it off when wheels sit side by side under one shared band. Defaults to true. */
  highlight?: boolean;
  /** Blocks dragging and adjusting, and dims the wheel. Defaults to false. */
  disabled?: boolean;
  /** Settles without easing, independently of the system preference. */
  disableAnimation?: boolean;
  className?: string;
  ref?: Ref<ViewInstance>;
};

const DEG = Math.PI / 180;
// Momentum follows UIScrollView's normal deceleration (0.998 per ms): speed
// decays exponentially with a time constant of about half a second, so a
// flick travels its release velocity times that constant. The wheel picks
// the row nearest that point and decays onto it exactly, as UIPickerView
// does, with no overshoot.
const DECAY_TIME = 0.5; // s
const MAX_VELOCITY = 140; // rows per s, caps a hard fling
// Below this release speed the wheel just eases onto the nearest row.
const MIN_FLING = 1.5; // rows per s
// Easing.out(Easing.exp) is 1 - 2^(-10t); its starting slope is 10·ln 2,
// which sets the duration that matches the finger's release velocity.
const DECAY = Easing.out(Easing.exp);
const DECAY_SLOPE = 10 * Math.LN2;
// UIScrollView's rubber band: past an end the wheel moves less and less.
const RUBBER = 0.55;
const SNAP_MS = 220;
const STEP_MS = 300;
const BOUNCE_MS = 420;
// Rows rendered past the visible ones on each side, so a fast fling never
// shows a gap while React catches up with the wheel.
const OVERSCAN = 3;
// Share of a row before the horizon where rows disappear (about 82°).
const HORIZON_GAP = 0.35;

const clamp = (value: number, lo: number, hi: number) => {
  "worklet";
  return Math.min(hi, Math.max(lo, value));
};

export function wheelOptionValue(option: WheelPickerOption) {
  return typeof option === "string" ? option : option.value;
}

export function wheelOptionLabel(option: WheelPickerOption) {
  return typeof option === "string" ? option : option.label;
}

/** How far past an end the wheel moves for `over` rows of finger travel. */
function rubberBand(over: number, span: number) {
  "worklet";
  return (1 - 1 / ((over * RUBBER) / span + 1)) * span;
}

/**
 * An iOS-style picker wheel: rows sit on a drum, follow your finger, coast
 * after a flick and settle on the nearest row.
 */
export function WheelPicker({
  options,
  value,
  defaultValue,
  onValueChange,
  onValueCommit,
  visibleCount = 7,
  itemHeight = 36,
  align = "center",
  highlight = true,
  disabled = false,
  disableAnimation = false,
  className = "",
  style,
  accessibilityLabel,
  ref,
  ...props
}: WheelPickerProps) {
  const reducedMotion = useReducedMotionPreference();
  const reduce = reducedMotion || disableAnimation;
  const last = Math.max(0, options.length - 1);
  const controlled = value !== undefined;

  const indexOf = useCallback(
    (target: string | undefined) => {
      const index = options.findIndex(
        (option) => wheelOptionValue(option) === target,
      );
      return index < 0 ? 0 : index;
    },
    [options],
  );

  const [internal, setInternal] = useState(() => defaultValue ?? value);
  const selected = indexOf(controlled ? value : internal);
  // The row nearest the center, which picks the rows to render.
  const [center, setCenter] = useState(selected);

  // Drum geometry: each row spans `angle` degrees and rows past `cutoff` sit
  // behind the horizon. The radius makes one row of arc one row tall, so the
  // row under the band moves exactly with the finger.
  const { angle, radius, height, cutoff, span } = useMemo(() => {
    const side = Math.max(1, Math.floor(visibleCount / 2));
    const edge = side + 1;
    const step = 90 / edge;
    const r = itemHeight / (step * DEG);
    const tall = Math.round(2 * r * Math.sin(side * step * DEG) + itemHeight);
    return {
      angle: step,
      radius: r,
      cutoff: edge,
      height: tall,
      span: tall / itemHeight,
    };
  }, [visibleCount, itemHeight]);

  // Scroll position in rows: a float index, the one source of truth.
  const scroll = useSharedValue(selected);
  // The row last reported, so each row notifies once.
  const reported = useSharedValue(selected);
  // True from touch-down until the wheel rests.
  const busy = useSharedValue(false);
  const start = useSharedValue(0);
  const touchY = useSharedValue(0);
  const spinning = useSharedValue(false);
  const max = useSharedValue(last);

  useEffect(() => {
    max.value = last;
    if (scroll.value > last && !busy.value) {
      scroll.value = last;
      reported.value = last;
    }
  }, [busy, last, max, reported, scroll]);

  const report = useCallback(
    (index: number) => {
      setCenter(index);
      const option = options[clamp(index, 0, last)];
      if (option === undefined) return;
      const next = wheelOptionValue(option);
      if (!controlled) setInternal(next);
      onValueChange?.(next);
    },
    [controlled, last, onValueChange, options],
  );

  const commit = useCallback(
    (index: number) => {
      const option = options[clamp(index, 0, last)];
      if (option !== undefined) onValueCommit?.(wheelOptionValue(option));
    },
    [last, onValueCommit, options],
  );

  // Follow a value set from outside, but never fight a finger or a fling.
  useEffect(() => {
    if (busy.value || selected === reported.value) return;
    reported.value = selected;
    setCenter(selected);
    cancelAnimation(scroll);
    scroll.value = reduce
      ? selected
      : withTiming(selected, { duration: STEP_MS, easing: EASE_OUT });
  }, [busy, reduce, reported, scroll, selected]);

  useAnimatedReaction(
    () => clamp(Math.round(scroll.value), 0, max.value),
    (row, previous) => {
      if (previous === null || row === reported.value) return;
      reported.value = row;
      scheduleOnRN(report, row);
    },
  );

  /**
   * Bring the wheel to rest on row `to`. With a release `velocity` (rows per
   * second) heading that way, it decays onto the row at the finger's speed;
   * otherwise it eases there over `duration`.
   */
  // No default parameters: the worklet plugin doesn't capture constants used
  // in them, which throws on the UI thread.
  const settle = (to: number, velocity: number, duration: number) => {
    "worklet";
    const distance = to - scroll.value;
    const done = (finished?: boolean) => {
      "worklet";
      if (!finished) return;
      busy.value = false;
      scheduleOnRN(commit, to);
    };
    if (reduce || Math.abs(distance) < 0.001) {
      scroll.value = to;
      done(true);
      return;
    }
    const decaying =
      Math.abs(velocity) >= MIN_FLING &&
      Math.sign(velocity) === Math.sign(distance);
    scroll.value = decaying
      ? withTiming(
          to,
          {
            duration: clamp(
              ((DECAY_SLOPE * Math.abs(distance)) / Math.abs(velocity)) * 1000,
              SNAP_MS,
              3000,
            ),
            easing: DECAY,
          },
          done,
        )
      : withTiming(to, { duration, easing: EASE_OUT }, done);
  };

  const pan = Gesture.Pan()
    .enabled(!disabled && options.length > 1)
    // Vertical drags own the wheel; sideways ones go on to the page.
    .activeOffsetY([-4, 4])
    .failOffsetX([-16, 16])
    .onBegin((event) => {
      // A touch on a moving wheel stops it; one on a resting wheel may be a tap.
      spinning.value = busy.value;
      touchY.value = event.y;
      cancelAnimation(scroll);
      busy.value = true;
      start.value = scroll.value;
    })
    .onUpdate((event) => {
      const next = start.value - event.translationY / itemHeight;
      if (next < 0) scroll.value = -rubberBand(-next, span);
      else if (next > max.value)
        scroll.value = max.value + rubberBand(next - max.value, span);
      else scroll.value = next;
    })
    .onEnd((event) => {
      const from = scroll.value;
      // Pulled past an end: spring back to it.
      if (from < 0 || from > max.value) {
        settle(clamp(Math.round(from), 0, max.value), 0, BOUNCE_MS);
        return;
      }
      const velocity = clamp(
        -event.velocityY / itemHeight,
        -MAX_VELOCITY,
        MAX_VELOCITY,
      );
      const target = clamp(
        Math.round(from + velocity * DECAY_TIME),
        0,
        max.value,
      );
      settle(target, velocity, SNAP_MS);
    })
    .onFinalize((_, success) => {
      if (success || !busy.value) return;
      // A touch that never became a drag. On a resting wheel it's a tap, and
      // a row above or below the center turns the wheel to it; on a moving
      // wheel it stopped the spin, which lands on the nearest row.
      const here = Math.round(scroll.value);
      let rows = 0;
      if (!spinning.value) {
        const turn = Math.asin(
          clamp((touchY.value - height / 2) / radius, -1, 1),
        );
        rows = Math.round(turn / (angle * DEG));
      }
      settle(clamp(here + rows, 0, max.value), 0, rows ? STEP_MS : SNAP_MS);
    });

  const gesture = pan;

  const adjust = (event: AccessibilityActionEvent) => {
    if (disabled) return;
    const delta = event.nativeEvent.actionName === "increment" ? 1 : -1;
    const to = clamp(selected + delta, 0, last);
    if (to === selected) return;
    reported.value = to;
    cancelAnimation(scroll);
    scroll.value = reduce
      ? to
      : withTiming(to, { duration: STEP_MS, easing: EASE_OUT });
    report(to);
    commit(to);
  };

  const bandTop = (height - itemHeight) / 2;
  // The drum renders twice: a muted copy for the whole wheel, and a crisp
  // copy clipped to the band. A row crossing the band's edge shows both, split
  // at the edge, the way UIPickerView draws its selection.
  const renderRows = (tone: "muted" | "crisp", reach: number) => {
    const rows = [];
    const from = Math.max(0, center - reach);
    const to = Math.min(last, center + reach);
    for (let index = from; index <= to; index++) {
      const option = options[index];
      if (option === undefined) continue;
      rows.push(
        <WheelRow
          key={`${index}:${wheelOptionValue(option)}`}
          index={index}
          label={wheelOptionLabel(option)}
          scroll={scroll}
          angle={angle}
          radius={radius}
          cutoff={cutoff}
          top={bandTop}
          itemHeight={itemHeight}
          align={align}
          tone={tone}
        />,
      );
    }
    return rows;
  };

  const current = options[selected];

  return (
    <GestureDetector gesture={gesture}>
      <View
        {...props}
        ref={ref}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={accessibilityLabel}
        accessibilityValue={{
          text: current === undefined ? undefined : wheelOptionLabel(current),
        }}
        accessibilityState={{ disabled }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={adjust}
        className={`overflow-hidden ${disabled ? "opacity-50" : ""} ${className}`}
        style={[{ height }, style]}
      >
        {highlight ? (
          <View
            style={[styles.band, { top: bandTop, height: itemHeight }]}
            className="rounded-xl bg-foreground/5"
          />
        ) : null}
        {renderRows("muted", cutoff + OVERSCAN)}
        <View
          style={[
            styles.band,
            styles.clip,
            { top: bandTop, height: itemHeight },
          ]}
        >
          <View style={[styles.band, { top: -bandTop, height }]}>
            {/* Only rows within a row of the center reach the band. */}
            {renderRows("crisp", 1 + OVERSCAN)}
          </View>
        </View>
      </View>
    </GestureDetector>
  );
}

function WheelRow({
  index,
  label,
  scroll,
  angle,
  radius,
  cutoff,
  top,
  itemHeight,
  align,
  tone,
}: {
  index: number;
  label: string;
  scroll: SharedValue<number>;
  angle: number;
  radius: number;
  cutoff: number;
  top: number;
  itemHeight: number;
  align: "left" | "center" | "right";
  tone: "muted" | "crisp";
}) {
  const rowStyle = useAnimatedStyle(() => {
    const offset = index - scroll.value;
    const distance = Math.abs(offset);
    // Rows go before they reach the horizon: near 90° the projection flips
    // them, so the last stretch fades out instead.
    const horizon = cutoff - HORIZON_GAP;
    if (distance >= horizon) return { opacity: 0, transform: [] };
    const fade = clamp((horizon - distance) / (1 - HORIZON_GAP), 0, 1);
    const turn = offset * angle * DEG;
    // Rows on the back of the drum recede: React Native has no translateZ,
    // so the depth becomes a scale under the same perspective.
    const eye = radius * 3;
    const depth = radius * (1 - Math.cos(turn));
    return {
      // The muted drum fades a little toward the horizon.
      opacity:
        tone === "crisp"
          ? 1
          : (1 - Math.min(1, distance / cutoff) * 0.45) * fade,
      transform: [
        { perspective: eye },
        { translateY: radius * Math.sin(turn) },
        { rotateX: `${-offset * angle}deg` },
        { scale: eye / (eye + depth) },
      ],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.row, { top, height: itemHeight }, rowStyle]}
    >
      <Text
        numberOfLines={1}
        className={`px-4 text-xl ${tone === "crisp" ? "text-foreground" : "text-muted"} ${align === "left" ? "text-left" : align === "right" ? "text-right" : "text-center"}`}
      >
        {label}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  band: {
    position: "absolute",
    left: 0,
    right: 0,
    pointerEvents: "none",
  },
  clip: {
    overflow: "hidden",
  },
  row: {
    position: "absolute",
    left: 0,
    right: 0,
    justifyContent: "center",
  },
});
