# Add to Cart

An add to cart button that morphs into a quantity stepper. The pill resizes, the label fades away, and minus and plus open out from the centre around a rolling count. At 1 the minus turns into a bin, and removing the last item folds the stepper back into the button.

```tsx
import * as Haptics from "expo-haptics";
import { AddToCart } from "./src";

<AddToCart
  quantity={quantity}
  onQuantityChange={(next) => {
    setQuantity(next);
    Haptics.selectionAsync();
  }}
/>
```

- Use `quantity` and `onQuantityChange` for controlled use, or `defaultQuantity` alone. 0 shows the add button.
- `max` (default 99) disables the plus at the limit.
- `onQuantityChange` fires for every add, step and removal, the place for a haptic. The showcase plays a firm tap on add, a tick per step and a warning buzz on remove.
- The pill sizes itself to the add label, so translated labels fit.

## Accessibility

- The add button is named "Add to cart". In the stepper, minus reads "Remove one" or "Remove from cart" at 1, plus reads "Add one", and the count is read as "2 in cart" and announced as it changes. `labels` translates them all.
- `disabled` blocks every button and dims the control.
- Reduced motion, or `disableAnimation`, swaps the faces and count without motion.

Copy this directory, `hooks/use-presence.ts`, `hooks/use-reduced-motion.ts`, `primitives/roll-text.tsx`, `styles/motion.ts`, and the semantic tokens in `styles/theme.css`. The icons need `react-native-svg`.
