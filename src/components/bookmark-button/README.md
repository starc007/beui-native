# Bookmark Button

A save toggle. Saving drops a filled ribbon into the bookmark from above. It lands with a little spring and a check cuts into it while the label rolls to Saved. Unsaving lifts the ribbon back out the top.

```tsx
import * as Haptics from "expo-haptics";
import { BookmarkButton } from "./src";

<BookmarkButton
  saved={saved}
  onSavedChange={(next) => {
    setSaved(next);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }}
  name="this article"
/>
```

- Use `saved` and `onSavedChange` for controlled use, or `defaultSaved` alone.
- `showLabel={false}` gives a round icon-only button, for rows and cards.
- `onSavedChange` fires on each press, the place for a haptic. The component has no haptics dependency.

## Accessibility

- A button with one steady name, "Save" or "Save {name}", whose selected state carries saved or not, so the name never changes under a screen reader. `labels` translates the words.
- `disabled` blocks presses and dims the button.
- Reduced motion, or `disableAnimation`, fades the ribbon in place of the drop.

Copy this directory, `hooks/use-press-scale.ts`, `hooks/use-presence.ts`, `hooks/use-reduced-motion.ts`, `primitives/drawn-path.tsx`, `primitives/roll-text.tsx`, `styles/motion.ts`, and the semantic tokens in `styles/theme.css`. The ribbon needs `react-native-svg`.
