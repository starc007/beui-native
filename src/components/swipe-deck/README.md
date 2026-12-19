# Swipe Deck

A stack of cards to swipe left or right. The top card follows your finger and tilts around where you grabbed it, with Like and Pass stamps fading in. Past the threshold, or on a fast flick, it flies off at the release speed while the cards behind lean forward and settle. Undo brings the last card back from the side it left.

```tsx
import * as Haptics from "expo-haptics";
import { SwipeDeck } from "./src";

<SwipeDeck
  items={stays}
  renderCard={(stay) => <StayCard stay={stay} />}
  onThresholdChange={(direction) => {
    if (direction) Haptics.selectionAsync();
  }}
  onSwipe={(stay, direction) => save(stay.id, direction)}
/>
```

- Each item needs an `id` and a `label`. The label is what screen readers hear.
- Use `value` and `onValueChange` for controlled use, or `defaultValue` alone. The value lists every swipe so far, oldest first. Swiped cards stay in `items`.
- `onThresholdChange` fires as a drag crosses the swipe point either way, the place for a haptic. The component has no haptics dependency.
- `threshold` is the drag distance that swipes on release (110 by default). A fast flick needs less.
- `visible` sets how many cards show in the stack, `aspectRatio` the card shape (3/4 by default).
- `controls={false}` hides the pass, undo and like buttons. `leftIcon` and `rightIcon` replace their icons.
- Vertical drags that start on a card still scroll the page. A drag only takes the card once it moves sideways.

## Accessibility

- The top card is one element named "{label}, card 1 of 4" with Like, Pass and Undo actions. Cards behind it are hidden from screen readers.
- Each swipe and undo is announced. `labels` translates every string.
- The buttons are named Pass, Undo and Like, and undo has a 48-point touch area.
- Reduced motion, or `disableAnimation`, drops the tilt, throw and springs: cards fade out and move into place directly.

Copy this directory, `hooks/use-press-scale.ts`, `hooks/use-reduced-motion.ts`, `primitives/render-icon.tsx`, `styles/motion.ts`, and the semantic tokens in `styles/theme.css`. The icons need `react-native-svg`.
