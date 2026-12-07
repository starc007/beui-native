import * as Haptics from "expo-haptics";
import { Platform } from "react-native";
import { FollowButton } from "../../src";
import { DemoSection } from "./demo";

const haptics = Platform.OS !== "web";

export function FollowButtonShowcase() {
  return (
    <DemoSection className="flex-row justify-center">
      <FollowButton
        name="Maya"
        onFollowingChange={(following) => {
          if (!haptics) return;
          void Haptics.impactAsync(
            following
              ? Haptics.ImpactFeedbackStyle.Medium
              : Haptics.ImpactFeedbackStyle.Light,
          );
        }}
      />
    </DemoSection>
  );
}
