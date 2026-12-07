import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Platform, Text, View } from "react-native";
import { LockToggle } from "../../src";
import { DemoSection, DemoStatus } from "./demo";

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

const FILES = ["Tax return 2026.pdf", "Passport scan.jpg"];

export function LockToggleShowcase() {
  const [locked, setLocked] = useState(true);
  return (
    <View className="gap-10">
      <DemoSection title="With a label">
        <DemoStatus>
          {locked
            ? "Only you can open this note."
            : "Anyone with the link can open this note."}
        </DemoStatus>
        <LockToggle
          locked={locked}
          onLockedChange={(next) => {
            setLocked(next);
            feel(next);
          }}
        />
      </DemoSection>
      <DemoSection title="Icon only">
        <View className="rounded-2xl border border-border">
          {FILES.map((name, index) => (
            <View
              key={name}
              className={`flex-row items-center gap-3 py-3 pr-3 pl-4 ${index > 0 ? "border-t border-border" : ""}`}
            >
              <Text className="flex-1 text-sm text-foreground">{name}</Text>
              <LockToggle
                showLabel={false}
                defaultLocked={index === 0}
                accessibilityLabel={`Lock ${name}`}
                onLockedChange={feel}
              />
            </View>
          ))}
        </View>
      </DemoSection>
    </View>
  );
}
