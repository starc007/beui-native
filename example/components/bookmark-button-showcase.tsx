import * as Haptics from "expo-haptics";
import { Platform, View } from "react-native";
import { BookmarkButton } from "../../src";
import { DemoSection } from "./demo";

const haptics = Platform.OS !== "web";

// The ribbon lands with a firm tap; lifting it out is lighter.
function feel(saved: boolean) {
  if (!haptics) return;
  void Haptics.impactAsync(
    saved
      ? Haptics.ImpactFeedbackStyle.Medium
      : Haptics.ImpactFeedbackStyle.Light,
  );
}

export function BookmarkButtonShowcase() {
  return (
    <DemoSection className="items-center">
      <View className="flex-row items-center gap-3">
        <BookmarkButton name="this article" onSavedChange={feel} />
        <BookmarkButton
          showLabel={false}
          name="this article"
          onSavedChange={feel}
        />
      </View>
    </DemoSection>
  );
}
