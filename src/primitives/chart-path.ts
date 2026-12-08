import { useEffect, useRef } from "react";
import {
  type SharedValue,
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { EASE_OUT } from "../styles/motion";

const DRAW = { duration: 820, easing: EASE_OUT };
const MORPH = { duration: 420, easing: EASE_OUT };

export type ChartBox = {
  width: number;
  height: number;
  /** Space kept clear above the highest point. */
  padTop: number;
  /** Space kept clear below the lowest point. */
  padBottom: number;
  /** Space kept clear left of the first point and right of the last. */
  padX?: number;
  /** Fixed ends for the scale; left out, the values set them. */
  min?: number;
  max?: number;
};

/** Where each value sits in the box, left to right and top to bottom. */
export function chartPoints(values: number[], box: ChartBox) {
  const low = box.min ?? Math.min(...values);
  const high = box.max ?? Math.max(...values);
  const inner = box.height - box.padTop - box.padBottom;
  const last = Math.max(values.length - 1, 1);
  const padX = box.padX ?? 0;
  const xs = values.map((_, i) => padX + (i / last) * (box.width - padX * 2));
  // A flat series sits across the middle.
  const ys = values.map((v) =>
    high === low
      ? box.padTop + inner / 2
      : box.padTop + (1 - (v - low) / (high - low)) * inner,
  );
  return { xs, ys };
}

/** A smooth curve through the points, flat at each one so it never overshoots. */
export function smoothPath(xs: number[], ys: number[]) {
  "worklet";
  let d = "";
  for (let i = 0; i < xs.length; i++) {
    const x = xs[i] ?? 0;
    const y = ys[i] ?? 0;
    if (i === 0) {
      d = `M${x.toFixed(1)} ${y.toFixed(1)}`;
      continue;
    }
    const px = xs[i - 1] ?? 0;
    const py = ys[i - 1] ?? 0;
    const cx = ((px + x) / 2).toFixed(1);
    d += ` C${cx} ${py.toFixed(1)} ${cx} ${y.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}

/** Linear blend of two point lists of the same length. */
export function blend(from: number[], to: number[], t: number) {
  "worklet";
  const out: number[] = [];
  for (let i = 0; i < to.length; i++) {
    const a = from[i] ?? to[i] ?? 0;
    const b = to[i] ?? 0;
    out.push(a + (b - a) * t);
  }
  return out;
}

/** Longer than any curve through the points, so a dash can cover all of it. */
function dashFor(xs: number[], ys: number[]) {
  let length = 0;
  for (let i = 1; i < xs.length; i++) {
    length += Math.hypot(
      (xs[i] ?? 0) - (xs[i - 1] ?? 0),
      (ys[i] ?? 0) - (ys[i - 1] ?? 0),
    );
  }
  return length * 1.5 + 1;
}

/** The y of point `i` right now, partway through any morph. */
export function pointY(
  from: SharedValue<number[]>,
  to: SharedValue<number[]>,
  morph: SharedValue<number>,
  i: number,
) {
  "worklet";
  const b = to.value[i] ?? 0;
  const a = from.value[i] ?? b;
  return a + (b - a) * morph.value;
}

/**
 * Animated paths for a line chart. The line draws in from the left the first
 * time and whenever the number of points changes; new values with the same
 * number of points morph in place instead, so switching a range glides.
 * `xs`, `from`, `to` and `morph` place the points on the UI thread, and
 * `drawn` runs 0 to 1 as the line draws in.
 */
export function useChartShape(
  values: number[],
  box: ChartBox,
  animate: boolean,
) {
  const xs = useSharedValue<number[]>([]);
  const from = useSharedValue<number[]>([]);
  const to = useSharedValue<number[]>([]);
  const morph = useSharedValue(1);
  const drawn = useSharedValue(animate ? 0 : 1);
  const filled = useSharedValue(animate ? 0 : 1);
  const dash = useSharedValue(1);
  const bottom = useSharedValue(box.height);
  const last = useRef<{ count: number; width: number } | null>(null);
  const { width, height, padTop, padBottom, padX, min, max } = box;

  useEffect(() => {
    if (!width || values.length === 0) return;
    const next = chartPoints(values, {
      width,
      height,
      padTop,
      padBottom,
      padX,
      min,
      max,
    });
    const before = last.current;
    last.current = { count: values.length, width };
    bottom.value = height;
    dash.value = dashFor(next.xs, next.ys);
    xs.value = next.xs;

    if (before && before.count === values.length && before.width === width) {
      // Same points, new values: glide from wherever the line is now.
      from.value = blend(from.value, to.value, morph.value);
      to.value = next.ys;
      if (animate) {
        morph.value = 0;
        morph.value = withTiming(1, MORPH);
      } else {
        morph.value = 1;
      }
      return;
    }

    from.value = next.ys;
    to.value = next.ys;
    morph.value = 1;
    // A resize redraws in place; a new set of points draws in again.
    if (animate && (!before || before.count !== values.length)) {
      drawn.value = 0;
      filled.value = 0;
      drawn.value = withTiming(1, DRAW);
      filled.value = withDelay(240, withTiming(1, DRAW));
    } else {
      drawn.value = 1;
      filled.value = 1;
    }
  }, [values, width, height, padTop, padBottom, padX, min, max, animate]);

  const lineProps = useAnimatedProps(() => {
    const ys = blend(from.value, to.value, morph.value);
    return {
      d: smoothPath(xs.value, ys),
      strokeDasharray: [dash.value, dash.value],
      strokeDashoffset: dash.value * (1 - drawn.value),
    };
  });
  const areaProps = useAnimatedProps(() => {
    const ys = blend(from.value, to.value, morph.value);
    const n = xs.value.length;
    const line = smoothPath(xs.value, ys);
    const start = xs.value[0] ?? 0;
    const end = xs.value[n - 1] ?? 0;
    return {
      d: n ? `${line} L${end} ${bottom.value} L${start} ${bottom.value} Z` : "",
      fillOpacity: filled.value,
    };
  });

  return { xs, from, to, morph, drawn, lineProps, areaProps };
}
