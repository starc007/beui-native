import * as Haptics from "expo-haptics";
import { Platform } from "react-native";
import { StarRating } from "../../src";
import { DemoSection } from "./demo";

const haptics = Platform.OS !== "web";

export function StarRatingShowcase() {
  return (
    <DemoSection className="flex-row justify-center">
      <StarRating
        // A tick for each star the finger crosses.
        onValueChange={() => {
          if (haptics) void Haptics.selectionAsync();
        }}
        size={36}
        gap={8}
        accessibilityLabel="Rating"
      />
    </DemoSection>
  );
}
