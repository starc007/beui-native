import { type Ref, useEffect, useRef, useState } from "react";
import {
  type ColorValue,
  StyleSheet,
  View,
  type ViewInstance,
  type ViewProps,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { useResolveClassNames } from "uniwind";
import { useReducedMotionPreference } from "../../hooks/use-reduced-motion";
import { SparkBurst } from "../../primitives/spark-burst";
import { EASE_OUT, motion } from "../../styles/motion";

const STAR =
  "M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z";
// One beat per star, so a new rating travels along the row as a wave.
const STAGGER = 60;
const FILL = { duration: 280, easing: EASE_OUT };
const DRAIN = { duration: 180, easing: EASE_OUT };
const LIFT = { duration: 110, easing: EASE_OUT };

export type StarRatingLabels = {
  /** Accessible name of the rating. */
  rating: string;
  /** Spoken value, with `{value}` and `{max}` placeholders. */
  value: string;
};

export const starRatingLabels: StarRatingLabels = {
  rating: "Rating",
  value: "{value} of {max} stars",
};

export type StarRatingProps = Omit<ViewProps, "children"> & {
  /** Selected stars, 0 for none, for controlled use. */
  value?: number;
  /** The initial rating when uncontrolled. Defaults to 0. */
  defaultValue?: number;
  /** Called with each new rating, while dragging too: the place for a selection haptic. */
  onValueChange?: (value: number) => void;
  /** Called once a tap or drag ends, with the rating it settled on. */
  onValueCommit?: (value: number) => void;
  /** Number of stars. Defaults to 5. */
  max?: number;
  /** Star size in points. Defaults to 28. */
  size?: number;
  /** Space between stars in points. Defaults to 6. */
  gap?: number;
  /** Shows the rating without taking input. Defaults to false. */
  readOnly?: boolean;
  /** Blocks input and dims the stars. Defaults to false. */
  disabled?: boolean;
  /** Fills and drains without motion, independently of the system preference. */
  disableAnimation?: boolean;
  /** The accessible name and spoken value, for translation. */
  labels?: Partial<StarRatingLabels>;
  className?: string;
  ref?: Ref<ViewInstance>;
};

type Sweep = { from: number; to: number; id: number; pop: boolean };

/**
 * A star rating. Tap a star, or drag across the row to scrub. A new rating
 * sends a wave down the row: each newly lit star hops and fills in turn, and
 * the chosen star lands last with a pop and a burst of sparks. Lowering it
 * drains the stars right to left.
 */
export function StarRating({
  value: valueProp,
  defaultValue = 0,
  onValueChange,
  onValueCommit,
  max = 5,
  size = 28,
  gap = 6,
  readOnly = false,
  disabled = false,
  disableAnimation = false,
  labels,
  className = "",
  style,
  accessibilityLabel,
  ref,
  ...props
}: StarRatingProps) {
  const text = { ...starRatingLabels, ...labels };
  const [internal, setInternal] = useState(defaultValue);
  const value = Math.max(0, Math.min(max, valueProp ?? internal));
  const reducedMotion = useReducedMotionPreference();
  const animate = !reducedMotion && !disableAnimation;
  const [scrubbing, setScrubbing] = useState(false);

  // The last change, so fills wave left to right and drains right to left.
  // Any change plays, from a tap, a drag or a parent setting `value`.
  // Detected during render, so the wave starts in the same commit.
  const [seen, setSeen] = useState(value);
  const [sweep, setSweep] = useState<Sweep>({
    from: value,
    to: value,
    id: 0,
    pop: false,
  });
  if (seen !== value) {
    setSeen(value);
    setSweep((last) => ({
      from: seen,
      to: value,
      id: last.id + 1,
      pop: !scrubbing,
    }));
  }

  const { color: lit } = useResolveClassNames("text-amber-400");
  const { backgroundColor: empty } = useResolveClassNames("bg-foreground/10");

  const set = (next: number) => {
    if (next === value) return;
    if (valueProp === undefined) setInternal(next);
    onValueChange?.(next);
  };
  // Choosing the star that is already set replays its pop.
  const commit = (next: number) => {
    if (next === value) {
      setSweep((last) => ({
        from: next,
        to: next,
        id: last.id + 1,
        pop: true,
      }));
    } else {
      set(next);
    }
    onValueCommit?.(next);
  };

  const starAt = (x: number) =>
    Math.max(1, Math.min(max, Math.floor((x + gap / 2) / (size + gap)) + 1));

  const interactive = !readOnly && !disabled;
  const tap = Gesture.Tap()
    .enabled(interactive)
    .runOnJS(true)
    .onEnd((event, success) => {
      if (success) commit(starAt(event.x));
    });
  const pan = Gesture.Pan()
    .enabled(interactive)
    .runOnJS(true)
    .activeOffsetX([-6, 6])
    .failOffsetY([-12, 12])
    .onStart((event) => {
      setScrubbing(true);
      set(starAt(event.x));
    })
    .onUpdate((event) => set(starAt(event.x)))
    .onEnd((event) => {
      setScrubbing(false);
      commit(starAt(event.x));
    })
    .onFinalize(() => setScrubbing(false));

  const delayOf = (star: number) => {
    const { from, to } = sweep;
    if (to > from && star > from && star <= to)
      return (star - from - 1) * STAGGER;
    if (to < from && star > to && star <= from) return (from - star) * STAGGER;
    return 0;
  };

  return (
    <GestureDetector gesture={Gesture.Exclusive(pan, tap)}>
      <View
        {...props}
        ref={ref}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={accessibilityLabel ?? text.rating}
        accessibilityState={{ disabled }}
        accessibilityValue={{
          min: 0,
          max,
          now: value,
          text: text.value
            .replace("{value}", String(value))
            .replace("{max}", String(max)),
        }}
        accessibilityActions={
          interactive
            ? [{ name: "increment" }, { name: "decrement" }]
            : undefined
        }
        onAccessibilityAction={({ nativeEvent }) => {
          if (nativeEvent.actionName === "increment")
            set(Math.min(max, value + 1));
          if (nativeEvent.actionName === "decrement")
            set(Math.max(0, value - 1));
        }}
        style={[{ gap }, style]}
        className={`flex-row self-start ${disabled ? "opacity-50" : ""} ${className}`}
      >
        {Array.from({ length: max }, (_, index) => {
          const star = index + 1;
          return (
            <Star
              key={star}
              lit={star <= value}
              delay={delayOf(star)}
              sweep={sweep.id}
              pop={sweep.pop && star === sweep.to}
              size={size}
              animate={animate}
              litColor={lit}
              emptyColor={empty}
            />
          );
        })}
      </View>
    </GestureDetector>
  );
}

function Star({
  lit,
  delay,
  sweep,
  pop,
  size,
  animate,
  litColor,
  emptyColor,
}: {
  lit: boolean;
  delay: number;
  /** Changes with each new rating, so a star can hop again. */
  sweep: number;
  /** This star is the chosen one: it pops and throws sparks. */
  pop: boolean;
  size: number;
  animate: boolean;
  litColor: ColorValue | undefined;
  emptyColor: ColorValue | undefined;
}) {
  const fill = useSharedValue(lit ? 1 : 0);
  const scale = useSharedValue(1);
  const wasLit = useRef(lit);
  const [burst, setBurst] = useState(0);

  // Plays once per sweep; `sweep` marks each one.
  useEffect(() => {
    // Only a star that lights in this sweep hops; the chosen one pops higher.
    const lights = lit && !wasLit.current;
    wasLit.current = lit;
    if (!animate) {
      fill.value = lit ? 1 : 0;
      scale.value = 1;
      return;
    }
    fill.value = withDelay(delay, withTiming(lit ? 1 : 0, lit ? FILL : DRAIN));
    if (lit && (lights || pop)) {
      scale.value = withDelay(
        delay,
        withSequence(
          withTiming(pop ? 1.3 : 1.15, LIFT),
          withSpring(1, motion.press),
        ),
      );
    }
    if (pop && lit) setBurst((value) => value + 1);
  }, [sweep, animate]);

  const starStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  const fillStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, fill.value * 3),
    transform: [{ scale: fill.value }],
  }));

  return (
    <View style={{ width: size, height: size }}>
      <SparkBurst
        id={burst}
        color={litColor}
        count={6}
        distance={size * 0.85}
        delay={delay}
      />
      <Animated.View style={[StyleSheet.absoluteFill, starStyle]}>
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d={STAR} fill={emptyColor} />
        </Svg>
        <Animated.View style={[StyleSheet.absoluteFill, fillStyle]}>
          <Svg width={size} height={size} viewBox="0 0 24 24">
            <Path d={STAR} fill={litColor} />
          </Svg>
        </Animated.View>
      </Animated.View>
    </View>
  );
}
