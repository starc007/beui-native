import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Platform, Text, View } from "react-native";
import { FollowButton } from "../../src";
import { DemoSection, DemoStatus } from "./demo";

const haptics = Platform.OS !== "web";

function feel(following: boolean) {
  if (!haptics) return;
  void Haptics.impactAsync(
    following
      ? Haptics.ImpactFeedbackStyle.Medium
      : Haptics.ImpactFeedbackStyle.Light,
  );
}

const PEOPLE = [
  { name: "Maya Chen", handle: "@maya", initials: "MC" },
  { name: "Leo Park", handle: "@leopark", initials: "LP" },
  { name: "Ines Duarte", handle: "@ines", initials: "ID" },
];

export function FollowButtonShowcase() {
  const [count, setCount] = useState(0);
  return (
    <DemoSection title="Suggested">
      <DemoStatus>
        {count === 0
          ? "Follow someone to see them in your feed."
          : `Following ${count} of ${PEOPLE.length}.`}
      </DemoStatus>
      <View className="rounded-2xl border border-border">
        {PEOPLE.map((person, index) => (
          <View
            key={person.handle}
            className={`flex-row items-center gap-3 p-3 ${index > 0 ? "border-t border-border" : ""}`}
          >
            <View className="size-10 items-center justify-center rounded-full bg-foreground/5">
              <Text className="text-sm font-medium text-muted">
                {person.initials}
              </Text>
            </View>
            <View className="flex-1">
              <Text className="text-sm font-medium text-foreground">
                {person.name}
              </Text>
              <Text className="text-sm text-muted">{person.handle}</Text>
            </View>
            <FollowButton
              name={person.name}
              onFollowingChange={(following) => {
                setCount((value) => value + (following ? 1 : -1));
                feel(following);
              }}
            />
          </View>
        ))}
      </View>
    </DemoSection>
  );
}
