import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Platform, Text, View } from "react-native";
import { LikeButton } from "../../src";
import { DemoSection, DemoStatus } from "./demo";

const haptics = Platform.OS !== "web";

// A firm tap on like, a lighter one on unlike.
function feel(liked: boolean) {
  if (!haptics) return;
  void Haptics.impactAsync(
    liked
      ? Haptics.ImpactFeedbackStyle.Medium
      : Haptics.ImpactFeedbackStyle.Light,
  );
}

export function LikeButtonShowcase() {
  const [liked, setLiked] = useState(false);
  return (
    <View className="gap-10">
      <DemoSection title="With a count">
        <DemoStatus>
          {liked ? "You and 128 others liked this." : "128 people liked this."}
        </DemoStatus>
        <View className="gap-3 rounded-2xl border border-border p-4">
          <Text className="text-sm leading-5 text-foreground">
            Shipped the new onboarding today. Three screens, no forms.
          </Text>
          <View className="-ml-3 flex-row">
            <LikeButton
              count={128}
              liked={liked}
              onLikedChange={(next) => {
                setLiked(next);
                feel(next);
              }}
            />
          </View>
        </View>
      </DemoSection>
      <DemoSection title="Icon only">
        <View className="flex-row gap-2">
          <LikeButton onLikedChange={feel} />
          <LikeButton defaultLiked onLikedChange={feel} />
        </View>
      </DemoSection>
    </View>
  );
}
