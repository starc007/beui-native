import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Platform, Text, View } from "react-native";
import { BookmarkButton } from "../../src";
import { DemoSection, DemoStatus } from "./demo";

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

const ARTICLES = [
  "How springs make UI feel physical",
  "Designing for one thumb",
  "Motion that respects reduced motion",
];

export function BookmarkButtonShowcase() {
  const [saved, setSaved] = useState(false);
  return (
    <View className="gap-10">
      <DemoSection title="With a label">
        <DemoStatus>
          {saved ? "Saved to your reading list." : "Not saved yet."}
        </DemoStatus>
        <BookmarkButton
          saved={saved}
          onSavedChange={(next) => {
            setSaved(next);
            feel(next);
          }}
          name="this article"
        />
      </DemoSection>
      <DemoSection title="Icon only">
        <View className="rounded-2xl border border-border">
          {ARTICLES.map((title, index) => (
            <View
              key={title}
              className={`flex-row items-center gap-3 py-3 pr-3 pl-4 ${index > 0 ? "border-t border-border" : ""}`}
            >
              <Text className="flex-1 text-sm text-foreground">{title}</Text>
              <BookmarkButton
                showLabel={false}
                name={title}
                defaultSaved={index === 1}
                onSavedChange={feel}
              />
            </View>
          ))}
        </View>
      </DemoSection>
    </View>
  );
}
