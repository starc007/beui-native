import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Platform, View } from "react-native";
import { Button, NotificationBell } from "../../src";
import { DemoSection, DemoStatus } from "./demo";

const haptics = Platform.OS !== "web";

export function NotificationBellShowcase() {
  const [count, setCount] = useState(0);
  return (
    <DemoSection title="Unread">
      <DemoStatus>
        {count === 0
          ? "All caught up. Send one to ring the bell."
          : `${count} unread. Tap the bell to read them.`}
      </DemoStatus>
      <View className="flex-row items-center gap-4">
        <NotificationBell
          count={count}
          onCountChange={(next) => {
            setCount(next);
            if (haptics) void Haptics.selectionAsync();
          }}
        />
        <Button
          variant="secondary"
          onPress={() => {
            setCount((value) => value + 1);
            // The bell rings with a warning-style double tap.
            if (haptics) {
              void Haptics.notificationAsync(
                Haptics.NotificationFeedbackType.Warning,
              );
            }
          }}
        >
          Send a notification
        </Button>
      </View>
    </DemoSection>
  );
}
