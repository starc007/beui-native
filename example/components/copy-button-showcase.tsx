import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { Platform, Text, View } from "react-native";
import { CopyButton } from "../../src";
import { DemoSection } from "./demo";

const haptics = Platform.OS !== "web";
const INSTALL = "npx beui add copy-button";
const LINK = "beui.dev/invite/7Q2X";

// Copies, then confirms with a success tap once the text is on the clipboard.
async function copy(text: string) {
  await Clipboard.setStringAsync(text);
  if (haptics) {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }
}

export function CopyButtonShowcase() {
  return (
    <View className="gap-10">
      <DemoSection title="Icon only">
        <View className="flex-row items-center gap-3 rounded-2xl border border-border py-2 pr-2 pl-4">
          <Text className="flex-1 font-mono text-sm text-foreground">
            {INSTALL}
          </Text>
          <CopyButton onCopy={() => copy(INSTALL)} />
        </View>
      </DemoSection>
      <DemoSection title="With a label">
        <View className="flex-row items-center gap-3 rounded-2xl border border-border py-2 pr-2 pl-4">
          <Text className="flex-1 text-sm text-muted">{LINK}</Text>
          <CopyButton showLabel onCopy={() => copy(LINK)} />
        </View>
      </DemoSection>
    </View>
  );
}
