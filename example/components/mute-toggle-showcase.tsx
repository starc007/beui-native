import * as Haptics from "expo-haptics";
import { Platform } from "react-native";
import { MuteToggle } from "../../src";
import { DemoSection } from "./demo";

const haptics = Platform.OS !== "web";

export function MuteToggleShowcase() {
  return (
    <DemoSection className="flex-row justify-center">
      <MuteToggle
        onMutedChange={(muted) => {
          if (!haptics) return;
          void Haptics.impactAsync(
            muted
              ? Haptics.ImpactFeedbackStyle.Rigid
              : Haptics.ImpactFeedbackStyle.Soft,
          );
        }}
        accessibilityLabel="Mute"
      />
    </DemoSection>
  );
}
