# Line Chart

A line chart that draws itself in from the left over a soft fill. Drag across it to scrub: a crosshair and dot snap from point to point, and a label above shows the value. New values with the same number of points morph in place, so switching a range glides instead of redrawing.

```tsx
import * as Haptics from "expo-haptics";
import { LineChart } from "./src";

<LineChart
  values={steps}
  pointLabels={["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]}
  formatValue={(value) => value.toLocaleString()}
  onScrub={(index) => {
    setPoint(index);
    if (index !== null) Haptics.selectionAsync();
  }}
/>
```

- `values` run oldest first. The width fills the container; `height` (default 160) is the plot, with a 34 point strip above it for the scrub label. `tooltip={false}` drops the strip and the label.
- `onScrub` fires with each point the finger lands on, then `null` when it lets go, so a selection haptic there ticks once per point. Use it to show the value somewhere else too, such as a header.
- `formatValue` writes values in the label and for screen readers; `pointLabels` adds a dimmed label, such as a date, after it.
- `baseline` draws a dashed line at the first value. `fill={false}` drops the fill. `color` defaults to the primary token. `min` and `max` fix the scale.
- The drag only starts on a sideways move, so the chart sits inside a vertical scroll view without catching it. `scrubbable={false}` turns it off.
- New values with a different number of points draw in again.

## Accessibility

- One adjustable control, named by `accessibilityLabel` (default "Chart"), that reads a summary: first, last, low and high. Swiping up or down with VoiceOver or TalkBack steps through the points, showing the crosshair and reading each value with its label.
- `labels` translates the name and the summary.
- Reduced motion, or `disableAnimation`, shows the line at once and swaps values without a morph.

Copy this directory, `primitives/chart-path.ts`, `hooks/use-reduced-motion.ts`, `styles/motion.ts`, and the semantic tokens in `styles/theme.css`. It uses Gesture Handler for the scrub, `react-native-worklets`, and `react-native-svg` for the line.
