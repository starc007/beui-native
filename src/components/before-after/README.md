# Before After

Two images split by a divider you drag. Grab the handle or anywhere on the frame, or tap to glide the divider there. A vertical swipe still scrolls the page. The line bends like a rope as it moves, its ends trailing the handle, and wobbles straight when it stops.

```tsx
import { BeforeAfter } from "./src";

<BeforeAfter
  before="https://example.com/raw.jpg"
  after="https://example.com/graded.jpg"
  labels={{ label: "Lake house, before and after grading" }}
/>
```

- `before` and `after` take a URL, `{ uri }`, or a bundled `require(...)`. Both are drawn with Skia to cover the frame and cut along the line's curve, so they line up pixel for pixel at every position.
- `value` (0 to 100) with `onValueChange` makes it controlled; `defaultValue` sets the start otherwise. A drag reports each whole percent; `onSlidingComplete` gets the exact final position.
- `onGrab` and `onEdge` are for haptics: a light tick when the divider is picked up and a bump when it hits either end.
- The bend follows the divider's speed, so drags, taps and the hint sweep all bend it. At either end the line reaches the edge and the handle stays whole inside the frame.
- `hint` sweeps the divider once after mounting to show it moves. The sweep never changes the value.
- `aspectRatio` sizes the frame (default 3/2). `showLabels` toggles the Before and After chips, which fade as the divider nears them.

## Accessibility

- The frame is one adjustable element with a value like "35% before". Swipe up or down with VoiceOver or TalkBack to move the divider 5%.
- The images are drawn, not separate elements, so describe them in `labels.label`. `labels` translates every built-in string.
- Reduced motion, or `disableAnimation`, keeps the line straight, skips the sweep and moves the divider without springs.

Copy this directory, `hooks/use-reduced-motion.ts`, `styles/motion.ts`, and the semantic tokens in `styles/theme.css`. It needs `@shopify/react-native-skia` and `react-native-svg`.
