import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { DateWheelPicker, WheelPicker } from "../../src";
import { DemoSection, DemoStatus } from "./demo";

const haptics = Platform.OS !== "web";

// A light tick for every row that reaches the center.
function tick() {
  if (haptics) void Haptics.selectionAsync();
}

const ROW = 36;

const REMINDERS = [
  { label: "At start", value: "0" },
  { label: "5 min before", value: "5" },
  { label: "10 min before", value: "10" },
  { label: "15 min before", value: "15" },
  { label: "30 min before", value: "30" },
  { label: "1 hour before", value: "60" },
  { label: "2 hours before", value: "120" },
  { label: "1 day before", value: "1440" },
  { label: "2 days before", value: "2880" },
  { label: "1 week before", value: "10080" },
];

const HOURS = Array.from({ length: 12 }, (_, index) => String(index + 1));
const MINUTES = Array.from({ length: 12 }, (_, index) =>
  String(index * 5).padStart(2, "0"),
);
const PERIODS = ["AM", "PM"];

function ReminderDemo() {
  const [reminder, setReminder] = useState("15");
  const label =
    REMINDERS.find((option) => option.value === reminder)?.label ?? "";
  return (
    <DemoSection title="Single wheel">
      <DemoStatus>{`Remind me ${label.toLowerCase()}.`}</DemoStatus>
      <WheelPicker
        options={REMINDERS}
        value={reminder}
        onValueChange={(next) => {
          setReminder(next);
          tick();
        }}
        accessibilityLabel="Reminder"
      />
    </DemoSection>
  );
}

function TimeDemo() {
  const [hour, setHour] = useState("9");
  const [minute, setMinute] = useState("30");
  const [period, setPeriod] = useState("AM");
  return (
    <DemoSection title="Side by side">
      <DemoStatus>{`Alarm at ${hour}:${minute} ${period}.`}</DemoStatus>
      <View className="flex-row px-6">
        {/* One band behind all three wheels. */}
        <View style={[StyleSheet.absoluteFill, styles.band]}>
          <View
            style={{ height: ROW }}
            className="w-full rounded-xl bg-foreground/5"
          />
        </View>
        <WheelPicker
          options={HOURS}
          value={hour}
          onValueChange={(next) => {
            setHour(next);
            tick();
          }}
          highlight={false}
          align="right"
          accessibilityLabel="Hour"
          className="flex-1"
        />
        <WheelPicker
          options={MINUTES}
          value={minute}
          onValueChange={(next) => {
            setMinute(next);
            tick();
          }}
          highlight={false}
          accessibilityLabel="Minute"
          className="flex-1"
        />
        <WheelPicker
          options={PERIODS}
          value={period}
          onValueChange={(next) => {
            setPeriod(next);
            tick();
          }}
          highlight={false}
          align="left"
          accessibilityLabel="AM or PM"
          className="flex-1"
        />
      </View>
    </DemoSection>
  );
}

function DateDemo() {
  const [date, setDate] = useState(() => new Date(1994, 0, 31));
  return (
    <DemoSection title="Date">
      <DemoStatus>
        Pick February and the day wheel shortens, landing on its last day.
      </DemoStatus>
      <DateWheelPicker
        value={date}
        onValueChange={(next) => {
          setDate(next);
          tick();
        }}
        accessibilityLabel="Birthday"
      />
      <Text className="text-center text-sm text-muted">
        {date.toLocaleDateString(undefined, { dateStyle: "long" })}
      </Text>
    </DemoSection>
  );
}

export function WheelPickerShowcase() {
  return (
    <View className="gap-10">
      <ReminderDemo />
      <TimeDemo />
      <DateDemo />
    </View>
  );
}

const styles = StyleSheet.create({
  band: {
    justifyContent: "center",
    pointerEvents: "none",
  },
});
