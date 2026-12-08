import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Platform, Text, View } from "react-native";
import { Button, Donut, type DonutSegment, NumberTicker } from "../../src";
import { DemoSection } from "./demo";

const haptics = Platform.OS !== "web";
const SPEND: DonutSegment[] = [
  { key: "food", label: "Food", value: 420 },
  { key: "travel", label: "Travel", value: 260 },
  { key: "home", label: "Home", value: 180 },
  { key: "fun", label: "Fun", value: 120 },
];
const GOAL = 8;

export function DonutShowcase() {
  const [glasses, setGlasses] = useState(5);
  const sum = SPEND.reduce((total, segment) => total + segment.value, 0);

  return (
    <>
      <DemoSection title="Breakdown">
        <View className="items-center">
          <Donut
            segments={SPEND}
            size={180}
            accessibilityLabel="Spending this month"
            onSelect={(index) => {
              if (index !== null && haptics) void Haptics.selectionAsync();
            }}
          >
            {(selected) => {
              const segment = selected === null ? null : SPEND[selected];
              return (
                <View className="items-center">
                  <Text className="text-xs text-muted">
                    {segment?.label ?? "This month"}
                  </Text>
                  <NumberTicker
                    value={segment?.value ?? sum}
                    prefix="$"
                    locale
                    className="text-xl font-semibold text-foreground"
                  />
                </View>
              );
            }}
          </Donut>
        </View>
      </DemoSection>

      <DemoSection title="Progress">
        <View className="flex-row items-center gap-5">
          <Donut
            segments={[{ value: glasses, label: "Water" }]}
            total={GOAL}
            size={96}
            thickness={10}
            accessibilityLabel="Water today"
          >
            <Text className="text-base font-semibold text-foreground">
              {glasses}/{GOAL}
            </Text>
          </Donut>
          <View className="flex-1 gap-2">
            <Text className="text-sm text-muted">Glasses of water</Text>
            <View className="flex-row gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={glasses === 0}
                onPress={() => setGlasses((n) => Math.max(0, n - 1))}
              >
                Less
              </Button>
              <Button
                size="sm"
                disabled={glasses === GOAL}
                onPress={() => setGlasses((n) => Math.min(GOAL, n + 1))}
              >
                More
              </Button>
            </View>
          </View>
        </View>
      </DemoSection>
    </>
  );
}
