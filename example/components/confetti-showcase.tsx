import * as Haptics from "expo-haptics";
import { Platform } from "react-native";
import { Button, ConfettiHost, confetti } from "../../src";
import { DemoSection } from "./demo";

const haptics = Platform.OS !== "web";

export function ConfettiShowcase() {
  return (
    <DemoSection className="items-center">
      {/* An app mounts one host near its root; this page mounts its own. */}
      <ConfettiHost />
      <Button
        className="self-center"
        onPress={() => {
          confetti();
          if (haptics) {
            void Haptics.notificationAsync(
              Haptics.NotificationFeedbackType.Success,
            );
          }
        }}
      >
        Celebrate
      </Button>
    </DemoSection>
  );
}
