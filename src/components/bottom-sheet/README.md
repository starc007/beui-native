# Bottom Sheet

A sheet that rises from the bottom edge, rests at snap points or at the height of its content, and follows your finger. It's built on Reanimated and Gesture Handler alone, with no sheet library to install.

```tsx
import {
  BottomSheet,
  BottomSheetHeader,
  BottomSheetScrollView,
} from "./src";

const [open, setOpen] = useState(false);

<BottomSheet
  open={open}
  onClose={() => setOpen(false)}
  snapPoints={["50%", "100%"]}
  topInset={insets.top}
  bottomInset={initialWindowMetrics?.insets.bottom ?? 0}
>
  <BottomSheetHeader title="Nearby places" />
  <BottomSheetScrollView>{rows}</BottomSheetScrollView>
</BottomSheet>
```

## Sizing

- `snapPoints` lists the heights it rests at, smallest first, in points or as a percentage of the window (`"50%"`). It opens at `initialSnap` and reports each one it settles on through `onSnapChange`.
- Without `snapPoints` it fits its content, up to the full height under `topInset`. When the content grows or shrinks while open, the top edge glides to the new height.
- `floating` lifts it off the bottom edge into a card: 8 points from the sides and above `bottomInset`, with all four corners rounded. It suits short, focused sheets such as a share card or a payment step.
- `useBottomSheet()` inside the sheet returns `close()` and `snapTo(index)` for your own controls.

## Dragging and scrolling

- The sheet follows your finger. A flick carries it to the snap point it's heading for, or closes it. Pulling past the tallest point or, with `dismissible={false}`, below the smallest one stretches and springs back.
- `BottomSheetScrollView` shares the drag with the sheet. Below the tallest point a drag moves the sheet and the list holds still. At the tallest point the list scrolls, and pulling down from its top moves the sheet again.
- Only one `BottomSheetScrollView` per sheet.

## Footer and keyboard

- `footer` stays pinned to the bottom of the visible sheet at every snap point, such as a composer or a confirm button.
- When the keyboard opens, the sheet rises with it, but never past `topInset`.
- Pass `bottomInset` to keep content and the footer clear of the home indicator. Inside a tab screen, `useSafeAreaInsets().bottom` also counts the tab bar, which the sheet covers, so use the device's inset: `initialWindowMetrics?.insets.bottom` from `react-native-safe-area-context`.

## Closing

- Swipe it down, tap the backdrop, or press the Android back button. `dismissible={false}` keeps it open until a control closes it.
- A flick closes at the speed of your finger, while a tap closes with a quick ease-in. The backdrop fades as the sheet drops below its smallest snap point.

## Accessibility

- The sheet is a modal for screen readers, named by `accessibilityLabel`, and shows above the whole window, tab bars included.
- The grabber is an adjustable control: swipe up or down on it with VoiceOver or TalkBack to expand or collapse between snap points. The iOS escape gesture closes the sheet when it's dismissible.
- The backdrop and the header's close button are named "Close". Pass `labels` to translate them.
- While it closes, the sheet ignores touches and is hidden from screen readers.
- Reduced motion, or `disableAnimation`, opens and closes with a fade and moves between snap points without a spring. Dragging still follows your finger.

Copy this directory, `hooks/use-reduced-motion.ts`, `primitives/agent-icons.tsx`, `primitives/overlay.tsx`, and the semantic tokens in `styles/theme.css`. It uses `react-native-svg` for its close icon, Gesture Handler and Reanimated for the drag and motion, and `react-native-worklets`. Its overlay uses `FullWindowOverlay` from `react-native-screens` on iOS, so it covers native tab bars.
