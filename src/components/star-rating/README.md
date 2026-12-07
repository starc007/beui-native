# Star Rating

A star rating you tap or scrub. A new rating sends a wave down the row: each newly lit star hops and fills in turn, and the chosen star lands last with a pop and a burst of sparks. Lowering it drains the stars right to left.

```tsx
import * as Haptics from "expo-haptics";
import { StarRating } from "./src";

<StarRating
  value={rating}
  onValueChange={(next) => {
    setRating(next);
    Haptics.selectionAsync();
  }}
/>
```

- Tap a star to pick it, or drag across the row to scrub. Tapping the current star replays its pop.
- `onValueChange` fires for every star the finger crosses, so a selection haptic there ticks once per star. `onValueCommit` fires once the tap or drag ends.
- `max` (default 5), `size` (default 28) and `gap` (default 6) shape the row. `readOnly` shows a rating without taking input.
- The drag only starts on a sideways move, so the row sits inside a vertical scroll view without catching it.

## Accessibility

- One adjustable control named "Rating", read as "3 of 5 stars". Swiping up or down with VoiceOver or TalkBack moves one star. `labels` translates the name and the spoken value.
- `disabled` blocks input and dims the stars.
- Reduced motion, or `disableAnimation`, fills and drains without motion and throws no sparks.

Copy this directory, `hooks/use-reduced-motion.ts`, `primitives/spark-burst.tsx`, `styles/motion.ts`, and the semantic tokens in `styles/theme.css`. It uses Gesture Handler for the tap and drag, and `react-native-svg` for the stars.
