import { type ReactNode, type Ref, useEffect, useState } from "react";
import {
  type ColorValue,
  Pressable,
  StyleSheet,
  View,
  type ViewInstance,
  type ViewProps,
} from "react-native";
import Animated, {
  type SharedValue,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import { useResolveClassNames } from "uniwind";
import { useReducedMotionPreference } from "../../hooks/use-reduced-motion";
import { EASE_OUT } from "../../styles/motion";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const SWEEP = { duration: 900, easing: EASE_OUT };
const SHIFT = { duration: 520, easing: EASE_OUT };
const FOCUS = { duration: 220, easing: EASE_OUT };
const LIFT = 4;
/** Theme tokens the segments cycle through when they bring no color. */
const PALETTE = [
  "text-primary",
  "text-success",
  "text-warning",
  "text-destructive",
  "text-muted",
] as const;

export type DonutSegment = {
  /** Stable identity, so a segment keeps its place as values change. */
  key?: string;
  value: number;
  /** Segment color. Defaults to the next theme token. */
  color?: ColorValue;
  /** Spoken name, and what `children` can show for the selection. */
  label?: string;
};

export type DonutLabels = {
  /** Accessible name of the chart. */
  chart: string;
  /** One segment, with `{label}`, `{value}` and `{percent}` placeholders. */
  segment: string;
};

export const donutLabels: DonutLabels = {
  chart: "Chart",
  segment: "{label}, {percent}%",
};

export type DonutProps = Omit<ViewProps, "children"> & {
  segments: DonutSegment[];
  /**
   * How much the whole ring holds. Left out, the segments fill it. Set it
   * higher to show progress: the rest of the ring stays as the track.
   */
  total?: number;
  /** Width and height in points. Defaults to 160. */
  size?: number;
  /** Ring width in points. Defaults to 16. */
  thickness?: number;
  /** Space between segments in points. Defaults to 4. */
  gap?: number;
  /** A faint full ring behind the segments. Defaults to true. */
  track?: boolean;
  /** The selected segment, for controlled use. */
  selected?: number | null;
  /**
   * Makes segments tappable. Called with the tapped segment, or null when the
   * selection clears: the place for a selection haptic.
   */
  onSelect?: (index: number | null) => void;
  /** Shown in the middle; a function gets the selected segment. */
  children?: ReactNode | ((selected: number | null) => ReactNode);
  /** Sweeps and shifts without motion, independently of the system preference. */
  disableAnimation?: boolean;
  /** The accessible name and spoken segment, for translation. */
  labels?: Partial<DonutLabels>;
  className?: string;
  ref?: Ref<ViewInstance>;
};

/**
 * A ring of segments with rounded ends. It sweeps in clockwise from the top,
 * and new values slide each segment to its new size. Tap a segment to lift
 * it out: it thickens, the rest fade back and the middle can show it. With a
 * `total`, one segment makes a progress ring.
 */
export function Donut({
  segments,
  total,
  size = 160,
  thickness = 16,
  gap = 4,
  track = true,
  selected: selectedProp,
  onSelect,
  children,
  disableAnimation = false,
  labels,
  className = "",
  style,
  accessibilityLabel,
  ref,
  ...props
}: DonutProps) {
  const text = { ...donutLabels, ...labels };
  const reducedMotion = useReducedMotionPreference();
  const animate = !reducedMotion && !disableAnimation;
  const palette = [
    useResolveClassNames(PALETTE[0]).color,
    useResolveClassNames(PALETTE[1]).color,
    useResolveClassNames(PALETTE[2]).color,
    useResolveClassNames(PALETTE[3]).color,
    useResolveClassNames(PALETTE[4]).color,
  ];
  const { backgroundColor: trackColor } =
    useResolveClassNames("bg-foreground/10");
  const [internal, setInternal] = useState<number | null>(null);
  const selected = selectedProp === undefined ? internal : selectedProp;

  // A selected segment grows 4 points, so leave room for it.
  const radius = (size - thickness - (onSelect ? LIFT : 0)) / 2;
  const around = 2 * Math.PI * radius;
  const sum = segments.reduce((acc, s) => acc + Math.max(0, s.value), 0);
  const whole = Math.max(total ?? sum, sum) || 1;
  // A lone segment is a progress arc: no gaps, its caps run past its ends.
  const split = segments.filter((s) => s.value > 0).length > 1;
  const trim = split ? gap + thickness : 0;

  let at = 0;
  const arcs = segments.map((segment, i) => {
    const share = Math.max(0, segment.value) / whole;
    const start = at * around + (split ? trim / 2 : 0);
    at += share;
    return {
      key: segment.key ?? String(i),
      start,
      length: Math.max(0, share * around - trim),
      color: segment.color ?? palette[i % palette.length],
      percent: Math.round(share * 100),
    };
  });

  const sweep = useSharedValue(animate ? 0 : 1);
  useEffect(() => {
    if (animate) sweep.value = withTiming(1, SWEEP);
    else sweep.value = 1;
  }, []);

  const choose = (next: number | null) => {
    if (next === selected) return;
    if (selectedProp === undefined) setInternal(next);
    onSelect?.(next);
  };

  // Which segment sits under a tap, by its angle clockwise from the top.
  const hit = (x: number, y: number) => {
    const dx = x - size / 2;
    const dy = y - size / 2;
    const distance = Math.hypot(dx, dy);
    if (distance < radius - thickness || distance > radius + thickness)
      return null;
    const angle = (Math.atan2(dx, -dy) + Math.PI * 2) % (Math.PI * 2);
    const point = (angle / (Math.PI * 2)) * around;
    const index = arcs.findIndex(
      (arc) =>
        arc.length > 0 &&
        point >= arc.start - trim / 2 &&
        point <= arc.start + arc.length + trim / 2,
    );
    return index === -1 ? null : index;
  };

  const spoken = (i: number) => {
    const segment = segments[i];
    const arc = arcs[i];
    if (!segment || !arc) return "";
    return text.segment
      .replace("{label}", segment.label ?? String(i + 1))
      .replace("{value}", String(segment.value))
      .replace("{percent}", String(arc.percent));
  };
  const value =
    selected !== null && selected !== undefined
      ? spoken(selected)
      : segments.map((_, i) => spoken(i)).join("; ");

  const step = (delta: number) => {
    const n = segments.length;
    if (!n) return;
    const current = selected ?? (delta > 0 ? -1 : n);
    choose(Math.min(n - 1, Math.max(0, current + delta)));
  };

  const center = typeof children === "function" ? children(selected) : children;
  const ring = (
    <Svg width={size} height={size} style={styles.turn}>
      {track ? (
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor}
          strokeWidth={thickness}
          fill="none"
        />
      ) : null}
      {arcs.map((arc, i) => (
        <Arc
          key={arc.key}
          size={size}
          radius={radius}
          around={around}
          start={arc.start}
          length={arc.length}
          color={arc.color}
          thickness={thickness}
          sweep={sweep}
          focus={
            selected === null || selected === undefined
              ? 0
              : selected === i
                ? 1
                : -1
          }
          animate={animate}
        />
      ))}
    </Svg>
  );

  return (
    <View
      {...props}
      ref={ref}
      accessible
      accessibilityRole={onSelect ? "adjustable" : "image"}
      accessibilityLabel={accessibilityLabel ?? text.chart}
      accessibilityValue={{ text: value }}
      accessibilityActions={
        onSelect ? [{ name: "increment" }, { name: "decrement" }] : undefined
      }
      onAccessibilityAction={({ nativeEvent }) => {
        if (nativeEvent.actionName === "increment") step(1);
        if (nativeEvent.actionName === "decrement") step(-1);
      }}
      style={[{ width: size, height: size }, style]}
      className={className}
    >
      {onSelect ? (
        <Pressable
          accessible={false}
          onPress={(event) => {
            const index = hit(
              event.nativeEvent.locationX,
              event.nativeEvent.locationY,
            );
            // Tapping the selected segment, or off the ring, lets it go.
            choose(index === selected ? null : index);
          }}
          style={StyleSheet.absoluteFill}
        >
          {/* Touches land on the Pressable, so the tap point isn't turned with the ring. */}
          <View pointerEvents="none">{ring}</View>
        </Pressable>
      ) : (
        ring
      )}
      {center ? (
        <View pointerEvents="none" style={styles.center}>
          {center}
        </View>
      ) : null}
    </View>
  );
}

function Arc({
  size,
  radius,
  around,
  start,
  length,
  color,
  thickness,
  sweep,
  focus,
  animate,
}: {
  size: number;
  radius: number;
  around: number;
  start: number;
  length: number;
  color: ColorValue | undefined;
  thickness: number;
  /** 0 to 1 as the ring first sweeps in. */
  sweep: SharedValue<number>;
  /** 1 when selected, -1 when another segment is, 0 when none is. */
  focus: number;
  animate: boolean;
}) {
  const from = useSharedValue(start);
  const span = useSharedValue(length);
  const lift = useSharedValue(focus);
  useEffect(() => {
    from.value = animate ? withTiming(start, SHIFT) : start;
    span.value = animate ? withTiming(length, SHIFT) : length;
  }, [start, length, animate]);
  useEffect(() => {
    lift.value = animate ? withTiming(focus, FOCUS) : focus;
  }, [focus, animate]);

  const arcProps = useAnimatedProps(() => {
    // The sweep reveals each segment as it passes, end to end.
    const shown = Math.min(
      span.value,
      Math.max(0, sweep.value * around - from.value),
    );
    return {
      strokeDasharray: [shown, around * 2],
      strokeDashoffset: -from.value,
      strokeWidth: thickness + Math.max(0, lift.value) * LIFT,
      strokeOpacity: shown < 0.5 ? 0 : 1 - Math.max(0, -lift.value) * 0.65,
    };
  });

  return (
    <AnimatedCircle
      cx={size / 2}
      cy={size / 2}
      r={radius}
      stroke={color}
      strokeLinecap="round"
      fill="none"
      animatedProps={arcProps}
    />
  );
}

const styles = StyleSheet.create({
  turn: { transform: [{ rotate: "-90deg" }] },
  center: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
  },
});
