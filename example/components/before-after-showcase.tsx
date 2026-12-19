import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Platform, Text, View } from "react-native";
import { BeforeAfter } from "../../src";
import { DemoSection } from "./demo";

const haptics = Platform.OS !== "web";

const photo = (id: string, extra = "") =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1200&h=800&q=80${extra}`;

const LAKE = "photo-1470770841072-f978cf4d019e";
const CITY = "photo-1477959858617-67f85cf4f1df";

export function BeforeAfterShowcase() {
  const [value, setValue] = useState(35);

  return (
    <View className="gap-8">
      <DemoSection title="Color grade">
        <BeforeAfter
          before={photo(LAKE, "&sat=-100&con=-20")}
          after={photo(LAKE)}
          labels={{ label: "Lake house at dawn, before and after grading" }}
          onGrab={() => {
            if (haptics) void Haptics.selectionAsync();
          }}
          onEdge={() => {
            if (haptics)
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          }}
        />
      </DemoSection>
      <DemoSection title="Controlled">
        <BeforeAfter
          value={value}
          onValueChange={setValue}
          hint={false}
          aspectRatio={4 / 3}
          before={photo(CITY, "&blur=200&sat=-40")}
          after={photo(CITY)}
          labels={{ label: "City skyline, blurred and sharp" }}
        />
        <View className="flex-row items-center justify-between px-1">
          <Text className="text-sm text-muted">Before</Text>
          <Text
            className="text-sm font-medium text-foreground"
            style={{ fontVariant: ["tabular-nums"] }}
          >
            {Math.round(value)}%
          </Text>
        </View>
      </DemoSection>
    </View>
  );
}
