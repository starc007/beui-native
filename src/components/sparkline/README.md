# Sparkline

A small trend line for rows and cards. It draws in from the left with its fill rising behind it, and a dot pops onto the newest value. New values with the same number of points morph in place.

```tsx
import { Sparkline } from "./src";

<Sparkline values={[6, 8, 7, 10, 9, 12, 10]} className="w-28" />
```

- `values` run oldest first. The width fills the container; set it with `className` or `style`. `height` defaults to 32.
- `color` defaults to the primary token. `strokeWidth` defaults to 2.
- `fill={false}` drops the fill and `showEnd={false}` the end dot.
- `min` and `max` fix the scale, so sparklines in a list compare with each other.
- New values with a different number of points draw in again.

## Accessibility

- One image read as "Trend from 6 to 10". Pass `accessibilityLabel` to name what it shows; `labels` translates the summary, with `{first}`, `{last}`, `{low}` and `{high}` placeholders.
- Reduced motion, or `disableAnimation`, shows the line at once and swaps values without a morph.

Copy this directory, `primitives/chart-path.ts`, `hooks/use-reduced-motion.ts`, `styles/motion.ts`, and the semantic tokens in `styles/theme.css`. It uses `react-native-svg` for the line.
