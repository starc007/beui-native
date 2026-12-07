# Confetti

Confetti for success moments, called like a toast: `confetti()` from any handler. Pieces pop out, slow at once, then tumble and sway as they drift down and fade.

```tsx
import * as Haptics from "expo-haptics";
import { ConfettiHost, confetti } from "./src";

// Once, near the root of the app.
<ConfettiHost />

// Anywhere.
confetti();
Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
```

- Mount one `ConfettiHost` near the root. It renders nothing until a burst, takes no touches, and unmounts its layer once the last piece has fallen. On iOS it draws above sheets and native tab bars.
- `origin` takes a point in window coordinates, such as from `measureInWindow`, for a pop where the user tapped. It defaults to the centre of the window.
- `count` (default 80), `angle` (default 90, straight up), `spread` (default 70) and `power` (default 1) shape the throw. `colors` replaces the theme's primary colour and the 5 accents.
- Each piece follows the same paper physics as beUI's web confetti, solved per frame on the UI thread, so a busy JS thread does not stutter it.

## Accessibility

- The layer is hidden from screen readers, and confetti is decoration: announce the success itself in your own UI.
- With reduced motion, or `disableAnimation` on the host, nothing is drawn.

Copy this directory, `hooks/use-reduced-motion.ts`, and the semantic tokens in `styles/theme.css`. It uses `FullWindowOverlay` from `react-native-screens` on iOS, and `react-native-worklets`.
