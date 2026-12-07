import * as Haptics from "expo-haptics";
import { Platform, View } from "react-native";
import { LikeButton } from "../../src";
import { DemoSection } from "./demo";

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
  return (
    <DemoSection className="items-center">
      <View className="flex-row items-center gap-2">
        <LikeButton count={128} onLikedChange={feel} />
        <LikeButton onLikedChange={feel} />
      </View>
    </DemoSection>
  );
}
