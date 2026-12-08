# Donut

A ring of segments with rounded ends. It sweeps in clockwise from the top, and new values slide each segment to its new size. Tap a segment to lift it out: it thickens, the rest fade back, and the middle can show it. With a `total`, a single segment makes a progress ring.

```tsx
import * as Haptics from "expo-haptics";
import { Donut } from "./src";

<Donut
  segments={[
    { label: "Food", value: 420 },
    { label: "Travel", value: 260 },
    { label: "Home", value: 180 },
  ]}
  onSelect={(index) => {
    if (index !== null) Haptics.selectionAsync();
  }}
>
  {(selected) => <Text>{selected === null ? "Total" : labels[selected]}</Text>}
</Donut>

<Donut segments={[{ value: 5 }]} total={8} size={96} thickness={10}>
  <Text>5/8</Text>
</Donut>
```

- Each segment is `{ value, label?, color?, key? }`. Colors default to the primary, success, warning, destructive and muted tokens in turn. Give `key` when segments can reorder.
- `total` sets how much the whole ring holds; left out, the segments fill it. Anything left shows as the track. `track={false}` hides the track.
- `size` (default 160), `thickness` (default 16) and `gap` (default 4, between segments) shape the ring.
- `onSelect` makes segments tappable and fires with the tapped segment, or `null` when a tap on the selected segment or off the ring clears it. `selected` controls the selection.
- `children` sit in the middle. Pass a function to get the selected segment.

## Accessibility

- One control named by `accessibilityLabel` (default "Chart") that reads every segment as "Food, 43%". With `onSelect` it is adjustable: swiping up or down with VoiceOver or TalkBack selects the next or previous segment and reads it.
- `labels` translates the name and the spoken segment, with `{label}`, `{value}` and `{percent}` placeholders.
- Reduced motion, or `disableAnimation`, shows the ring at once and changes sizes and selection in place.

Copy this directory, `hooks/use-reduced-motion.ts`, `styles/motion.ts`, and the semantic tokens in `styles/theme.css`. It uses `react-native-svg` for the ring.
