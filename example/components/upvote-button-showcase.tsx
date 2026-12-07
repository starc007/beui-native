import * as Haptics from "expo-haptics";
import { Platform, View } from "react-native";
import { UpvoteButton } from "../../src";
import { DemoSection } from "./demo";

const haptics = Platform.OS !== "web";

function feel(voted: boolean) {
  if (!haptics) return;
  void Haptics.impactAsync(
    voted
      ? Haptics.ImpactFeedbackStyle.Medium
      : Haptics.ImpactFeedbackStyle.Light,
  );
}

export function UpvoteButtonShowcase() {
  return (
    <DemoSection className="items-center">
      <View className="flex-row items-center gap-4">
        <UpvoteButton count={412} onVotedChange={feel} />
        <UpvoteButton
          count={27}
          orientation="horizontal"
          onVotedChange={feel}
        />
      </View>
    </DemoSection>
  );
}
