# Before After

Two layers split by a divider you drag. Grab the handle or anywhere on the frame, or tap to glide the divider there. A vertical swipe still scrolls the page.

```tsx
import { Image, StyleSheet } from "react-native";
import { BeforeAfter } from "./src";

<BeforeAfter
  before={<Image source={raw} style={StyleSheet.absoluteFill} />}
  after={<Image source={graded} style={StyleSheet.absoluteFill} />}
/>
```

- `before` and `after` fill the frame; give images `StyleSheet.absoluteFill` and `resizeMode="cover"`. Both layers keep their full size, so they line up at every position.
- `value` (0 to 100) with `onValueChange` makes it controlled; `defaultValue` sets the start otherwise. A drag reports each whole percent; `onSlidingComplete` gets the exact final position.
- `onGrab` and `onEdge` are for haptics: a light tick when the divider is picked up and a bump when it hits either end.
- `hint` sweeps the divider once after mounting to show it moves. The sweep never changes the value.
- `aspectRatio` sizes the frame (default 3/2). `showLabels` toggles the Before and After chips, which fade as the divider nears them.
- The cut is moved with transforms, not by resizing, so dragging does no layout work.

## Accessibility

- The frame is one adjustable element named "Before and after comparison", with a value like "35% before". Swipe up or down with VoiceOver or TalkBack to move the divider 5%.
- Label your images with `accessibilityLabel` if they need describing; `labels` translates the built-in strings.
- Reduced motion, or `disableAnimation`, skips the sweep and moves the divider without springs.

Copy this directory, `hooks/use-reduced-motion.ts`, `styles/motion.ts`, and the semantic tokens in `styles/theme.css`. The chevrons need `react-native-svg`.
