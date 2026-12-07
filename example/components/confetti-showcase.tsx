import * as Haptics from "expo-haptics";
import { useRef } from "react";
import { Platform, View, type ViewInstance } from "react-native";
import { Button, ConfettiHost, confetti } from "../../src";
import { DemoSection, DemoStatus } from "./demo";

const haptics = Platform.OS !== "web";

function celebrate() {
  if (haptics) {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }
}

export function ConfettiShowcase() {
  const button = useRef<ViewInstance>(null);
  return (
    <View className="gap-10">
      {/* An app mounts one host near its root; this page mounts its own. */}
      <ConfettiHost />
      <DemoSection title="From the centre">
        <DemoStatus>Call confetti() from any handler.</DemoStatus>
        <Button
          onPress={() => {
            confetti();
            celebrate();
          }}
        >
          Celebrate
        </Button>
      </DemoSection>
      <DemoSection title="From the button">
        <DemoStatus>
          Pass an origin for a smaller pop where you tapped.
        </DemoStatus>
        <Button
          ref={button}
          variant="secondary"
          onPress={() => {
            button.current?.measureInWindow((x, y, width, height) => {
              confetti({
                origin: { x: x + width / 2, y: y + height / 2 },
                count: 40,
                power: 0.7,
              });
              celebrate();
            });
          }}
        >
          Pop
        </Button>
      </DemoSection>
    </View>
  );
}
