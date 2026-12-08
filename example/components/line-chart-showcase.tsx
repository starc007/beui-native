import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Platform, Text, View } from "react-native";
import {
  LineChart,
  NumberTicker,
  Tabs,
  TabsList,
  TabsTrigger,
} from "../../src";
import { DemoSection } from "./demo";

const haptics = Platform.OS !== "web";
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const WEEKS = {
  this: [6200, 8400, 7100, 9800, 8900, 12400, 10100],
  last: [5400, 6100, 9200, 7600, 6800, 8300, 11200],
};
type Week = keyof typeof WEEKS;

const steps = (value: number) => value.toLocaleString("en-US");

export function LineChartShowcase() {
  const [week, setWeek] = useState<Week>("this");
  const [point, setPoint] = useState<number | null>(null);
  const values = WEEKS[week];
  const average = Math.round(
    values.reduce((sum, value) => sum + value, 0) / values.length,
  );
  const shown = point === null ? average : (values[point] ?? average);

  return (
    <DemoSection title="Scrub">
      <View className="gap-4">
        <Tabs
          value={week}
          onValueChange={(next) => setWeek(next as Week)}
          variant="pill"
        >
          <TabsList accessibilityLabel="Week">
            <TabsTrigger value="this">This week</TabsTrigger>
            <TabsTrigger value="last">Last week</TabsTrigger>
          </TabsList>
        </Tabs>
        <View className="gap-0.5">
          <Text className="text-sm text-muted">
            {point === null ? "Daily average" : DAYS[point]}
          </Text>
          <NumberTicker
            value={shown}
            suffix=" steps"
            locale
            className="text-2xl font-semibold text-foreground"
          />
        </View>
        <LineChart
          values={values}
          pointLabels={DAYS}
          formatValue={steps}
          baseline
          accessibilityLabel="Steps this week"
          onScrub={(index) => {
            setPoint(index);
            // A tick for each day the finger crosses.
            if (index !== null && haptics) void Haptics.selectionAsync();
          }}
        />
      </View>
    </DemoSection>
  );
}
