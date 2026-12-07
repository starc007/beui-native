# Follow Button

A follow toggle told in three beats. The label fades and the pill closes into a circle with a spinner, the spinner gives way to a check that draws itself, then the circle opens into an outlined Following pill. Pressing Following unfollows at once.

```tsx
import * as Haptics from "expo-haptics";
import { FollowButton } from "./src";

<FollowButton
  name="Maya Chen"
  onFollowingChange={(following) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }}
/>
```

- Use `following` and `onFollowingChange` for controlled use, or `defaultFollowing` alone. A parent setting `following` plays the same beats as a press.
- `onFollowingChange` fires on each press, the place for a haptic. The component has no haptics dependency.
- The pill sizes itself to its labels, so translated labels fit.

## Accessibility

- A button named "Follow" or "Follow {name}", whose selected state carries following or not. `labels` translates the words.
- `disabled` blocks presses and dims the button.
- Reduced motion, or `disableAnimation`, switches straight to Following with no circle.

Copy this directory, `hooks/use-press-scale.ts`, `hooks/use-presence.ts`, `hooks/use-reduced-motion.ts`, `primitives/agent-icons.tsx`, `primitives/drawn-path.tsx`, `primitives/roll-text.tsx`, `primitives/spin-glyph.tsx`, `styles/motion.ts`, and the semantic tokens in `styles/theme.css`. The spinner needs `react-native-svg`.
