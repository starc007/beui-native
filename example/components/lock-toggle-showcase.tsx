import * as Haptics from "expo-haptics";
import { Platform, View } from "react-native";
import { LockToggle } from "../../src";
import { DemoSection } from "./demo";

const haptics = Platform.OS !== "web";

// A heavy knock as the shackle seats; a light one as it pops open.
function feel(locked: boolean) {
  if (!haptics) return;
  void Haptics.impactAsync(
    locked
      ? Haptics.ImpactFeedbackStyle.Heavy
      : Haptics.ImpactFeedbackStyle.Light,
  );
}

export function LockToggleShowcase() {
  return (
    <DemoSection className="items-center">
      <View className="flex-row items-center gap-3">
        <LockToggle onLockedChange={feel} />
        <LockToggle showLabel={false} onLockedChange={feel} />
      </View>
    </DemoSection>
  );
}
