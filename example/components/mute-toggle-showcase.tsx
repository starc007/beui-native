import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Platform, Text, View } from "react-native";
import { MuteToggle } from "../../src";
import { DemoSection, DemoStatus } from "./demo";

const haptics = Platform.OS !== "web";

export function MuteToggleShowcase() {
  const [muted, setMuted] = useState(false);
  return (
    <DemoSection title="Call controls">
      <DemoStatus>
        {muted ? "Your mic is muted." : "Others can hear you."}
      </DemoStatus>
      <View className="flex-row items-center gap-3 rounded-2xl border border-border p-3">
        <View className="size-10 items-center justify-center rounded-full bg-foreground/5">
          <Text className="text-sm font-medium text-muted">MC</Text>
        </View>
        <View className="flex-1">
          <Text className="text-sm font-medium text-foreground">
            Design sync
          </Text>
          <Text className="text-sm text-muted">12:48</Text>
        </View>
        <MuteToggle
          muted={muted}
          onMutedChange={(next) => {
            setMuted(next);
            if (haptics) {
              void Haptics.impactAsync(
                next
                  ? Haptics.ImpactFeedbackStyle.Rigid
                  : Haptics.ImpactFeedbackStyle.Soft,
              );
            }
          }}
          accessibilityLabel="Mute microphone"
        />
      </View>
    </DemoSection>
  );
}
