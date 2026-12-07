# Upvote Button

A vote toggle where the vote rises through the button. The button fills with colour from the bottom, the arrow shoots out the top as a filled one rises in behind it, a +1 floats away and the count rolls up. Taking the vote back drains the fill and runs it all downward.

```tsx
import * as Haptics from "expo-haptics";
import { UpvoteButton } from "./src";

<UpvoteButton
  count={412}
  onVotedChange={(voted) =>
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
  }
/>
```

- Use `voted` and `onVotedChange` for controlled use, or `defaultVoted` alone.
- `count` is everyone else's votes. The viewer's own vote is added on top.
- `orientation="horizontal"` puts the arrow and count side by side in a pill, for toolbars. The default stacks them, for feeds.
- `onVotedChange` fires on each press, the place for a haptic. The component has no haptics dependency.

## Accessibility

- A button named "Upvote" whose selected state carries the vote, with the total read as its value. `labels` translates the name.
- `disabled` blocks presses and dims the button.
- Reduced motion, or `disableAnimation`, swaps the fill, arrow and count without motion and floats no +1.

Copy this directory, `hooks/use-press-scale.ts`, `hooks/use-presence.ts`, `hooks/use-reduced-motion.ts`, `primitives/roll-text.tsx`, `styles/motion.ts`, and the semantic tokens in `styles/theme.css`. The arrow needs `react-native-svg`.
