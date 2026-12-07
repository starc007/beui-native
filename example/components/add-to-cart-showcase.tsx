import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Platform, Text, View } from "react-native";
import { AddToCart } from "../../src";
import { DemoSection, DemoStatus } from "./demo";

const haptics = Platform.OS !== "web";

export function AddToCartShowcase() {
  const [quantity, setQuantity] = useState(0);
  return (
    <DemoSection title="Product">
      <DemoStatus>
        {quantity === 0
          ? "Nothing in your cart yet."
          : `${quantity} in your cart, $${(quantity * 24).toFixed(2)}.`}
      </DemoStatus>
      <View className="flex-row items-center gap-3 rounded-2xl border border-border p-3">
        <View className="flex-1">
          <Text className="text-sm font-medium text-foreground">
            Linen tote
          </Text>
          <Text className="text-sm text-muted">$24.00</Text>
        </View>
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
      </View>
    </DemoSection>
  );
}
