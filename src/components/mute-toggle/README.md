# Mute Toggle

A mute toggle. Muting recoils the speaker, folds the waves back into it from the outside in, then cuts a slash through it, leaving a clean gap. Unmuting lifts the slash, the speaker pumps, the waves spring back out from the inside, and a pulse ripples past them.

```tsx
import * as Haptics from "expo-haptics";
import { MuteToggle } from "./src";

<MuteToggle
  muted={muted}
  onMutedChange={(next) => {
    setMuted(next);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
  }}
  accessibilityLabel="Mute microphone"
/>
```

- Use `muted` and `onMutedChange` for controlled use, or `defaultMuted` alone. A parent changing `muted` plays the same motion.
- The gap the slash cuts is drawn in the background colour, so place the toggle on the page background or pass a matching `className`.
- `onMutedChange` fires on each press, the place for a haptic. The component has no haptics dependency.

## Accessibility

- A button named "Mute" whose selected state carries muted or not. Pass `accessibilityLabel` to say what it mutes, and `labels` to translate.
- `disabled` blocks presses and dims the toggle.
- Reduced motion, or `disableAnimation`, switches the waves and slash without motion.

Copy this directory, `hooks/use-press-scale.ts`, `hooks/use-reduced-motion.ts`, `primitives/drawn-path.tsx`, `styles/motion.ts`, and the semantic tokens in `styles/theme.css`. The speaker needs `react-native-svg`.
