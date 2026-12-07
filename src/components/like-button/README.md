# Like Button

A heart toggle. Liking dips the heart, blooms its fill out from the centre and throws a ring of sparks while the count rolls up. Unliking drains the fill and rolls the count back down.

```tsx
import * as Haptics from "expo-haptics";
import { LikeButton } from "./src";

<LikeButton
  count={128}
  liked={liked}
  onLikedChange={(next) => {
    setLiked(next);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }}
/>
```

- Use `liked` and `onLikedChange` for controlled use, or `defaultLiked` alone.
- `count` is everyone else's likes. The viewer's own like is added on top, so the number never double counts. Leave it out for an icon-only heart.
- `onLikedChange` fires on each press, the place for a haptic. The component has no haptics dependency.

## Accessibility

- A button named "Like" (`labels.like` translates it) whose selected state carries liked or not. The count is read as its value.
- `disabled` blocks presses and dims the button.
- Reduced motion, or `disableAnimation`, swaps the fill and count without motion and throws no sparks.

Copy this directory, `hooks/use-press-scale.ts`, `hooks/use-presence.ts`, `hooks/use-reduced-motion.ts`, `primitives/roll-text.tsx`, `primitives/spark-burst.tsx`, `styles/motion.ts`, and the semantic tokens in `styles/theme.css`. The heart needs `react-native-svg`.
