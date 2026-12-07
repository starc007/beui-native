import { type Ref, useMemo, useState } from "react";
import {
  StyleSheet,
  View,
  type ViewInstance,
  type ViewProps,
} from "react-native";
import { WheelPicker } from "./wheel-picker";

export type DateWheelPickerLabels = {
  /** Accessible name of the month wheel. */
  month: string;
  /** Accessible name of the day wheel. */
  day: string;
  /** Accessible name of the year wheel. */
  year: string;
  /** The twelve month names, January first. */
  months: string[];
};

export const dateWheelPickerLabels: DateWheelPickerLabels = {
  month: "Month",
  day: "Day",
  year: "Year",
  months: [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ],
};

export type DateWheelPickerProps = Omit<ViewProps, "children"> & {
  /** The selected date, for controlled use. Its time of day is kept. */
  value?: Date;
  /** The initial date when uncontrolled. Defaults to today. */
  defaultValue?: Date;
  /** Called with the new date each time a wheel lands on another row, including mid-drag. */
  onValueChange?: (date: Date) => void;
  /** Called once a wheel comes to rest, with the date it settled on. */
  onValueCommit?: (date: Date) => void;
  /** First year on the year wheel. Defaults to 100 years before this one. */
  minYear?: number;
  /** Last year on the year wheel. Defaults to 10 years after this one. */
  maxYear?: number;
  /** Rows visible through the window, odd. Defaults to 7. */
  visibleCount?: number;
  /** Row height in points. Defaults to 36. */
  itemHeight?: number;
  /** Blocks every wheel and dims the picker. Defaults to false. */
  disabled?: boolean;
  /** Settles without easing, independently of the system preference. */
  disableAnimation?: boolean;
  /** Month names and the wheels' accessible names, for translation. */
  labels?: Partial<DateWheelPickerLabels>;
  className?: string;
  ref?: Ref<ViewInstance>;
};

const daysIn = (year: number, month: number) =>
  new Date(year, month + 1, 0).getDate();

/** The same moment with a new year, month and day, the day clamped to the month. */
function withDay(base: Date, year: number, month: number, day: number) {
  const next = new Date(base);
  next.setFullYear(year, month, Math.min(day, daysIn(year, month)));
  return next;
}

/**
 * Month, day and year wheels side by side under one band. The day wheel
 * follows the month's length, and a day past the end clamps to the last one.
 */
export function DateWheelPicker({
  value,
  defaultValue,
  onValueChange,
  onValueCommit,
  minYear,
  maxYear,
  visibleCount = 7,
  itemHeight = 36,
  disabled = false,
  disableAnimation = false,
  labels,
  className = "",
  style,
  accessibilityLabel,
  ref,
  ...props
}: DateWheelPickerProps) {
  const text = { ...dateWheelPickerLabels, ...labels };
  const [internal, setInternal] = useState(() => defaultValue ?? new Date());
  const controlled = value !== undefined;
  const thisYear = new Date().getFullYear();
  const lo = minYear ?? thisYear - 100;
  const hi = Math.max(lo, maxYear ?? thisYear + 10);

  const raw = controlled ? value : internal;
  const year = Math.min(hi, Math.max(lo, raw.getFullYear()));
  const month = raw.getMonth();
  const day = Math.min(raw.getDate(), daysIn(year, month));
  const date = withDay(raw, year, month, day);

  const months = useMemo(
    () =>
      text.months.slice(0, 12).map((label, index) => ({
        label,
        value: String(index),
      })),
    [text.months],
  );
  const dayCount = daysIn(year, month);
  const days = useMemo(
    () => Array.from({ length: dayCount }, (_, index) => String(index + 1)),
    [dayCount],
  );
  const years = useMemo(
    () => Array.from({ length: hi - lo + 1 }, (_, index) => String(lo + index)),
    [hi, lo],
  );

  const change = (next: Date) => {
    if (!controlled) setInternal(next);
    onValueChange?.(next);
  };
  const settle = (next: Date) => onValueCommit?.(next);

  const shared = {
    visibleCount,
    itemHeight,
    disabled,
    disableAnimation,
    highlight: false,
  };

  // The latest date, so a commit after another wheel moved reads it whole.
  const parts = (y: number, m: number, d: number) => withDay(date, y, m, d);

  return (
    <View
      {...props}
      ref={ref}
      accessibilityLabel={accessibilityLabel}
      className={`flex-row ${className}`}
      style={style}
    >
      <View style={[StyleSheet.absoluteFill, styles.bandWrap]}>
        <View
          style={{ height: itemHeight }}
          className="w-full rounded-xl bg-foreground/5"
        />
      </View>
      <WheelPicker
        {...shared}
        options={months}
        value={String(month)}
        onValueChange={(next) => change(parts(year, Number(next), day))}
        onValueCommit={(next) => settle(parts(year, Number(next), day))}
        align="left"
        accessibilityLabel={text.month}
        className="flex-[1.6]"
      />
      <WheelPicker
        {...shared}
        options={days}
        value={String(day)}
        onValueChange={(next) => change(parts(year, month, Number(next)))}
        onValueCommit={(next) => settle(parts(year, month, Number(next)))}
        accessibilityLabel={text.day}
        className="flex-[0.8]"
      />
      <WheelPicker
        {...shared}
        options={years}
        value={String(year)}
        onValueChange={(next) => change(parts(Number(next), month, day))}
        onValueCommit={(next) => settle(parts(Number(next), month, day))}
        align="right"
        accessibilityLabel={text.year}
        className="flex-1"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bandWrap: {
    justifyContent: "center",
    pointerEvents: "none",
  },
});
