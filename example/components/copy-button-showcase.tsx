import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { Platform, View } from "react-native";
import { CopyButton } from "../../src";
import { DemoSection } from "./demo";

const haptics = Platform.OS !== "web";
const TEXT = "npx beui add copy-button";

// Copies, then confirms with a success tap once the text is on the clipboard.
async function copy() {
  await Clipboard.setStringAsync(TEXT);
  if (haptics) {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }
}

export function CopyButtonShowcase() {
  return (
    <DemoSection className="items-center">
      <View className="flex-row items-center gap-3">
        <CopyButton onCopy={copy} />
        <CopyButton showLabel onCopy={copy} />
      </View>
    </DemoSection>
  );
}
