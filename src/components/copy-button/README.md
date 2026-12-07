# Copy Button

Copies and confirms. The button tints, the copy icon shrinks away as a check scales in and draws its stroke, and with a label the word rolls to Copied. It settles back after `timeout`.

```tsx
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { CopyButton } from "./src";

<CopyButton
  onCopy={async () => {
    await Clipboard.setStringAsync(code);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }}
/>
```

- `onCopy` does the copying, so the component needs no clipboard library. It confirms once `onCopy` returns, or once its promise resolves. A rejected promise shows nothing.
- `timeout` (default 1600 ms) is how long the check holds.
- `showLabel` adds Copy and Copied next to the icon. Without it the button is a round icon.

## Accessibility

- A button named "Copy". Screen readers hear "Copied" once the copy lands. `labels` translates both.
- `disabled` blocks presses and dims the button.
- Reduced motion, or `disableAnimation`, swaps the icons without motion.

Copy this directory, `hooks/use-press-scale.ts`, `hooks/use-presence.ts`, `hooks/use-reduced-motion.ts`, `primitives/agent-icons.tsx`, `primitives/drawn-path.tsx`, `primitives/roll-text.tsx`, `styles/motion.ts`, and the semantic tokens in `styles/theme.css`. The copy icon needs `react-native-svg`.
