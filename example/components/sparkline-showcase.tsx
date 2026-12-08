import { useState } from "react";
import { Text, View } from "react-native";
import { Button, Sparkline } from "../../src";
import { DemoSection } from "./demo";

type Metric = { id: string; label: string; unit: string; values: number[] };

const METRICS: Metric[] = [
  { id: "steps", label: "Steps", unit: "k", values: [6, 8, 7, 10, 9, 12, 10] },
  { id: "sleep", label: "Sleep", unit: "h", values: [7, 6, 8, 7, 5, 9, 8] },
  { id: "water", label: "Water", unit: "L", values: [1, 2, 2, 1, 3, 2, 3] },
];

/** A new week of values, the same length, so the lines morph. */
function shuffle(values: number[]) {
  return values.map((value) =>
    Math.max(1, Math.round(value + (Math.random() - 0.5) * value * 0.8)),
  );
}

export function SparklineShowcase() {
  const [metrics, setMetrics] = useState(METRICS);

  return (
    <DemoSection title="Trends">
      <View className="gap-1">
        {metrics.map((metric) => (
          <View key={metric.id} className="flex-row items-center gap-4 py-2">
            <View className="flex-1 gap-0.5">
              <Text className="text-sm text-muted">{metric.label}</Text>
              <Text className="text-base font-semibold text-foreground">
                {metric.values[metric.values.length - 1]}
                {metric.unit}
              </Text>
            </View>
            <Sparkline
              values={metric.values}
              className="w-28"
              accessibilityLabel={`${metric.label} this week`}
            />
          </View>
        ))}
        <Button
          className="mt-2 self-center"
          variant="ghost"
          size="sm"
          onPress={() =>
            setMetrics((list) =>
              list.map((metric) => ({
                ...metric,
                values: shuffle(metric.values),
              })),
            )
          }
        >
          New week
        </Button>
      </View>
    </DemoSection>
  );
}
