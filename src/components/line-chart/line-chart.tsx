import { type Ref, useId, useState } from "react";
import {
  type ColorValue,
  Text,
  View,
  type ViewInstance,
  type ViewProps,
} from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Defs, Line, LinearGradient, Path, Stop } from "react-native-svg";
import { scheduleOnRN } from "react-native-worklets";
import { useResolveClassNames } from "uniwind";
import { useReducedMotionPreference } from "../../hooks/use-reduced-motion";
import {
  chartPoints,
  pointY,
  useChartShape,
} from "../../primitives/chart-path";
import { EASE_OUT } from "../../styles/motion";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const DOT = 10;
const PAD = 12;
/** The strip above the plot that holds the scrub label. */
const TIP = 34;
const SHOW = { duration: 140, easing: EASE_OUT };
const HIDE = { duration: 180, easing: EASE_OUT };

export type LineChartLabels = {
  /** Accessible name of the chart. */
  chart: string;
  /** Spoken summary, with `{first}`, `{last}`, `{low}` and `{high}` placeholders. */
  summary: string;
};

export const lineChartLabels: LineChartLabels = {
  chart: "Chart",
  summary: "From {first} to {last}, low {low}, high {high}",
};

export type LineChartProps = Omit<ViewProps, "children"> & {
  /** The series, oldest first. */
  values: number[];
  /** A label per point, such as a date, shown under the value while scrubbing. */
  pointLabels?: string[];
  /** Height of the plot in points, not counting the label strip. Defaults to 160. */
  height?: number;
  /** Line color. Defaults to the primary token. */
  color?: ColorValue;
  /** A soft fill under the line. Defaults to true. */
  fill?: boolean;
  /** A dashed line at the first value. Defaults to false. */
  baseline?: boolean;
  /** Fixed ends for the scale. */
  min?: number;
  max?: number;
  /** Text for a value in the scrub label and for screen readers. Defaults to `String`. */
  formatValue?: (value: number, index: number) => string;
  /** Keeps a strip above the plot for the scrub label. Defaults to true. */
  tooltip?: boolean;
  /** Turns scrubbing off. Defaults to true. */
  scrubbable?: boolean;
  /**
   * Called with the point under the finger each time it changes, then null
   * when you let go: the place for a selection haptic.
   */
  onScrub?: (index: number | null) => void;
  /** Draws and morphs without motion, independently of the system preference. */
  disableAnimation?: boolean;
  /** The accessible name and summary, for translation. */
  labels?: Partial<LineChartLabels>;
  className?: string;
  ref?: Ref<ViewInstance>;
};

/**
 * A line chart that draws itself in from the left over a soft fill. Drag
 * across it to scrub: a crosshair and dot snap from point to point and a
 * label above shows the value. New values with the same number of points
 * morph in place, so switching a range glides. A vertical drag still
 * scrolls the page.
 */
export function LineChart({
  values,
  pointLabels,
  height = 160,
  color,
  fill = true,
  baseline = false,
  min,
  max,
  formatValue = String,
  tooltip = true,
  scrubbable = true,
  onScrub,
  disableAnimation = false,
  labels,
  className = "",
  style,
  accessibilityLabel,
  ref,
  ...props
}: LineChartProps) {
  const text = { ...lineChartLabels, ...labels };
  const reducedMotion = useReducedMotionPreference();
  const animate = !reducedMotion && !disableAnimation;
  const { color: primary } = useResolveClassNames("text-primary");
  const { color: guide } = useResolveClassNames("text-muted");
  const { backgroundColor: page } = useResolveClassNames("bg-background");
  const stroke = color ?? primary;
  const fillId = `line-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [width, setWidth] = useState(0);
  const [scrubbed, setScrubbed] = useState<number | null>(null);
  const tip = tooltip ? TIP : 0;
  const box = {
    width,
    height,
    padTop: PAD,
    padBottom: PAD,
    padX: DOT / 2,
    min,
    max,
  };
  const shape = useChartShape(values, box, animate);

  // Scrubbing reads the points on the UI thread. `index` is the point under
  // the finger, or -1 between drags; `at` keeps the last one, so the
  // crosshair and label fade out where you let go.
  const index = useSharedValue(-1);
  const at = useSharedValue(0);
  const active = useSharedValue(0);
  const tipWidth = useSharedValue(0);
  const chartWidth = useSharedValue(0);
  const [labelAt, setLabelAt] = useState(0);

  const report = (i: number | null) => {
    setScrubbed(i);
    if (i !== null) setLabelAt(i);
    onScrub?.(i);
  };
  const pick = (x: number) => {
    "worklet";
    const xs = shape.xs.value;
    const n = xs.length;
    if (!n) return;
    const first = xs[0] ?? 0;
    const span = (xs[n - 1] ?? 0) - first || 1;
    const i = Math.min(
      n - 1,
      Math.max(0, Math.round(((x - first) / span) * (n - 1))),
    );
    if (i !== index.value) {
      index.value = i;
      at.value = i;
      scheduleOnRN(report, i);
    }
  };
  const release = () => {
    "worklet";
    if (index.value === -1) return;
    index.value = -1;
    active.value = withTiming(0, HIDE);
    scheduleOnRN(report, null);
  };
  const pan = usePanGesture({
    enabled: scrubbable && width > 0 && values.length > 0,
    activeOffsetX: [-3, 3],
    failOffsetY: [-12, 12],
    onActivate: (event) => {
      active.value = withTiming(1, SHOW);
      pick(event.x);
    },
    onUpdate: (event) => pick(event.x),
    onFinalize: () => release(),
  });

  // Screen readers step through the points one at a time.
  const step = (delta: number) => {
    const n = values.length;
    if (!n) return;
    const current = scrubbed ?? (delta > 0 ? -1 : n);
    const next = Math.min(n - 1, Math.max(0, current + delta));
    index.value = next;
    at.value = next;
    active.value = withTiming(1, SHOW);
    report(next);
  };

  const cross = useAnimatedStyle(() => {
    const i = at.value;
    return {
      opacity: active.value,
      transform: [{ translateX: (shape.xs.value[i] ?? 0) - 0.5 }],
    };
  });
  const dot = useAnimatedStyle(() => {
    const i = at.value;
    return {
      opacity: active.value,
      transform: [
        { translateX: (shape.xs.value[i] ?? 0) - DOT / 2 },
        {
          translateY:
            tip + pointY(shape.from, shape.to, shape.morph, i) - DOT / 2,
        },
        { scale: 0.6 + active.value * 0.4 },
      ],
    };
  });
  // The label follows the finger but never leaves the chart.
  const label = useAnimatedStyle(() => {
    const i = at.value;
    const x = shape.xs.value[i] ?? 0;
    const w = tipWidth.value;
    return {
      opacity: active.value,
      transform: [
        {
          translateX: Math.min(
            Math.max(0, x - w / 2),
            Math.max(0, chartWidth.value - w),
          ),
        },
        { translateY: (1 - active.value) * 4 },
      ],
    };
  });

  const shown = scrubbed === null ? undefined : values[scrubbed];
  const startY =
    width && values.length ? (chartPoints(values, box).ys[0] ?? 0) : 0;
  const low = values.length ? Math.min(...values) : 0;
  const high = values.length ? Math.max(...values) : 0;
  const summary = text.summary
    .replace("{first}", values.length ? formatValue(values[0] ?? 0, 0) : "")
    .replace(
      "{last}",
      values.length
        ? formatValue(values[values.length - 1] ?? 0, values.length - 1)
        : "",
    )
    .replace("{low}", formatValue(low, values.indexOf(low)))
    .replace("{high}", formatValue(high, values.indexOf(high)));
  const spoken =
    scrubbed === null || shown === undefined
      ? summary
      : [formatValue(shown, scrubbed), pointLabels?.[scrubbed]]
          .filter(Boolean)
          .join(", ");

  return (
    <GestureDetector gesture={pan}>
      <View
        {...props}
        ref={ref}
        accessible
        accessibilityRole={scrubbable ? "adjustable" : "image"}
        accessibilityLabel={accessibilityLabel ?? text.chart}
        accessibilityValue={{ text: spoken }}
        accessibilityActions={
          scrubbable
            ? [{ name: "increment" }, { name: "decrement" }]
            : undefined
        }
        onAccessibilityAction={({ nativeEvent }) => {
          if (nativeEvent.actionName === "increment") step(1);
          if (nativeEvent.actionName === "decrement") step(-1);
        }}
        onLayout={(event) => {
          setWidth(event.nativeEvent.layout.width);
          chartWidth.value = event.nativeEvent.layout.width;
          props.onLayout?.(event);
        }}
        style={[{ height: height + tip }, style]}
        className={className}
      >
        {tooltip ? (
          <Animated.View
            pointerEvents="none"
            onLayout={(event) => {
              tipWidth.value = event.nativeEvent.layout.width;
            }}
            style={[{ position: "absolute", top: 0, left: 0 }, label]}
            className="items-center rounded-full border border-border bg-background px-2.5 py-1"
          >
            <Text
              numberOfLines={1}
              className="text-xs font-semibold text-foreground"
              style={{ fontVariant: ["tabular-nums"] }}
            >
              {values[labelAt] === undefined
                ? " "
                : formatValue(values[labelAt], labelAt)}
              {pointLabels?.[labelAt] ? (
                <Text className="font-normal text-muted">
                  {`  ${pointLabels[labelAt]}`}
                </Text>
              ) : null}
            </Text>
          </Animated.View>
        ) : null}
        {width ? (
          <Svg width={width} height={height} style={{ marginTop: tip }}>
            {fill ? (
              <Defs>
                <LinearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={stroke} stopOpacity={0.18} />
                  <Stop offset="1" stopColor={stroke} stopOpacity={0} />
                </LinearGradient>
              </Defs>
            ) : null}
            {baseline ? (
              <Line
                x1={0}
                x2={width}
                y1={startY}
                y2={startY}
                stroke={guide}
                strokeOpacity={0.4}
                strokeWidth={1}
                strokeDasharray="2 4"
              />
            ) : null}
            {fill ? (
              <AnimatedPath
                fill={`url(#${fillId})`}
                animatedProps={shape.areaProps}
              />
            ) : null}
            <AnimatedPath
              stroke={stroke}
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              animatedProps={shape.lineProps}
            />
          </Svg>
        ) : null}
        <Animated.View
          pointerEvents="none"
          style={[
            { position: "absolute", top: tip, bottom: 0, left: 0, width: 1 },
            cross,
          ]}
          className="bg-foreground/20"
        />
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: "absolute",
              top: 0,
              left: 0,
              width: DOT,
              height: DOT,
              borderRadius: DOT / 2,
              backgroundColor: stroke,
              borderWidth: 2,
              borderColor: page,
            },
            dot,
          ]}
        />
      </View>
    </GestureDetector>
  );
}
