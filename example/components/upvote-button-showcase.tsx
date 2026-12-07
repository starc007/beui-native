import * as Haptics from "expo-haptics";
import { Platform, Text, View } from "react-native";
import { UpvoteButton } from "../../src";
import { DemoSection } from "./demo";

const haptics = Platform.OS !== "web";

function feel(voted: boolean) {
  if (!haptics) return;
  void Haptics.impactAsync(
    voted
      ? Haptics.ImpactFeedbackStyle.Medium
      : Haptics.ImpactFeedbackStyle.Light,
  );
}

const POSTS = [
  { title: "Show: a motion library for React Native", votes: 412 },
  { title: "Why springs beat durations for touch", votes: 98 },
];

export function UpvoteButtonShowcase() {
  return (
    <View className="gap-10">
      <DemoSection title="Vertical">
        <View className="rounded-2xl border border-border">
          {POSTS.map((post, index) => (
            <View
              key={post.title}
              className={`flex-row items-center gap-3 p-3 ${index > 0 ? "border-t border-border" : ""}`}
            >
              <UpvoteButton
                count={post.votes}
                defaultVoted={index === 1}
                onVotedChange={feel}
              />
              <Text className="flex-1 text-sm text-foreground">
                {post.title}
              </Text>
            </View>
          ))}
        </View>
      </DemoSection>
      <DemoSection title="Horizontal">
        <UpvoteButton
          count={27}
          orientation="horizontal"
          onVotedChange={feel}
        />
      </DemoSection>
    </View>
  );
}
