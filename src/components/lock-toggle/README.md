# Lock Toggle

A padlock toggle. Locking swings the shackle back over the body and drops it in with a knock, then the body fills solid around its keyhole and the key turns. Unlocking turns the key back, drains the fill, and pops the shackle up and open, while the label rolls between Locked and Unlocked.

```tsx
import * as Haptics from "expo-haptics";
import { LockToggle } from "./src";

<LockToggle
  locked={locked}
  onLockedChange={(next) => {
    setLocked(next);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  }}
/>
```

- Use `locked` and `onLockedChange` for controlled use, or `defaultLocked` alone. It starts locked by default.
- `showLabel={false}` gives a round icon-only button, for rows and cards.
- `onLockedChange` fires on each press, the place for a haptic. A heavy impact matches the knock of the shackle seating.

## Accessibility

- A button with one steady name, "Lock", whose selected state carries locked or not. Pass `accessibilityLabel` to say what it locks, and `labels` to translate the words.
- `disabled` blocks presses and dims the toggle.
- Reduced motion, or `disableAnimation`, switches the padlock without motion.

Copy this directory, `hooks/use-press-scale.ts`, `hooks/use-presence.ts`, `hooks/use-reduced-motion.ts`, `primitives/roll-text.tsx`, `styles/motion.ts`, and the semantic tokens in `styles/theme.css`. The padlock needs `react-native-svg`.
