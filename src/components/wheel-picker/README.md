# Wheel Picker

An iOS-style picker wheel. Rows sit on a drum, follow your finger, coast after a flick with the same deceleration as an iOS scroll view, and come to rest exactly on a row. Text inside the band is crisp and the rest of the drum is muted, split at the band edge like UIPickerView. `DateWheelPicker` puts month, day and year wheels side by side. Built on Reanimated and Gesture Handler alone.

```tsx
import { DateWheelPicker, WheelPicker } from "./src";

const [size, setSize] = useState("m");

<WheelPicker
  options={[
    { label: "Small", value: "s" },
    { label: "Medium", value: "m" },
    { label: "Large", value: "l" },
  ]}
  value={size}
  onValueChange={setSize}
  accessibilityLabel="Size"
/>

<DateWheelPicker value={date} onValueChange={setDate} />
```

## Wheel

- `options` takes strings or `{ label, value }` pairs. Use `value` and `onValueChange` for controlled use, or `defaultValue` alone.
- `onValueChange` fires each time another row reaches the center, during a drag or a fling too, so call your haptic there for a tick on every row (`Haptics.selectionAsync()` from `expo-haptics`). `onValueCommit` fires once the wheel comes to rest.
- `visibleCount` (odd, default 7) and `itemHeight` (default 36) size the drum. The wheel takes the width of its container.
- Tap a row above or below the center to turn the wheel to it. Touch a spinning wheel to stop it. Pulling past either end stretches like a scroll view and springs back.
- `align` sets the text alignment of the rows. For wheels side by side, pass `highlight={false}` to each and draw one band behind the group, as `DateWheelPicker` does.
- Only the rows near the center render, so long lists such as years stay cheap.

## Date

- `value` is a `Date`, and its time of day is kept. The day wheel follows the month's length: going from January 31 to February lands on its last day.
- `minYear` and `maxYear` bound the year wheel (default 100 years back to 10 years ahead).
- The wheels read month, day, year. Pass `labels` to translate the month names and the wheels' accessible names.

## Accessibility

- Each wheel is an adjustable control named by `accessibilityLabel`. VoiceOver and TalkBack read the selected row, and swiping up or down moves one row.
- `disabled` blocks dragging and adjusting and dims the wheel.
- Reduced motion, or `disableAnimation`, lands on a row without easing. Dragging still follows your finger.

Copy this directory and `hooks/use-reduced-motion.ts`, plus the semantic tokens in `styles/theme.css`. It uses Gesture Handler and Reanimated for the drag and motion, and `react-native-worklets`.
