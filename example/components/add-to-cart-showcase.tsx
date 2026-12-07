import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Platform } from "react-native";
import { AddToCart } from "../../src";
import { DemoSection } from "./demo";

const haptics = Platform.OS !== "web";

export function AddToCartShowcase() {
  const [quantity, setQuantity] = useState(0);
  return (
    <DemoSection className="flex-row justify-center">
      <AddToCart
        quantity={quantity}
        max={9}
        onQuantityChange={(next) => {
          if (haptics) {
            // A firm drop into the cart, a tick per step, a buzz on remove.
            if (quantity === 0) {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            } else if (next === 0) {
              void Haptics.notificationAsync(
                Haptics.NotificationFeedbackType.Warning,
              );
            } else {
              void Haptics.selectionAsync();
            }
          }
          setQuantity(next);
        }}
      />
    </DemoSection>
  );
}
