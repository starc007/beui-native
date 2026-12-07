import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Platform, Text, View } from "react-native";
import { StarRating } from "../../src";
import { DemoSection, DemoStatus } from "./demo";

const haptics = Platform.OS !== "web";
const WORDS = ["Not rated", "Poor", "Fair", "Good", "Great", "Loved it"];

export function StarRatingShowcase() {
  const [rating, setRating] = useState(0);
  return (
    <View className="gap-10">
      <DemoSection title="Tap or drag">
        <DemoStatus>
          {rating === 0
            ? "Tap a star, or drag across the row."
            : `${WORDS[rating]}, ${rating} of 5.`}
        </DemoStatus>
        <StarRating
          value={rating}
          onValueChange={(next) => {
            setRating(next);
            // A tick for each star the finger crosses.
            if (haptics) void Haptics.selectionAsync();
          }}
          size={36}
          gap={8}
          accessibilityLabel="Rate your stay"
        />
      </DemoSection>
      <DemoSection title="Read only">
        <View className="flex-row items-center gap-2">
          <StarRating value={4} readOnly size={16} gap={2} />
          <Text className="text-sm text-muted">4.0 · 212 reviews</Text>
        </View>
      </DemoSection>
    </View>
  );
}
