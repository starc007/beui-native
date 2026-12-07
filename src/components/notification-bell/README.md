# Notification Bell

A bell for unread notifications. Each new one swings the bell from its top while the clapper lags behind and ring waves pulse out on both sides. The badge pops out of the bell's shoulder, or bumps and rolls its count if it is already showing. Pressing the bell clears the count: the badge shrinks back into the bell and the bell gives a small nod.

```tsx
import * as Haptics from "expo-haptics";
import { NotificationBell } from "./src";

<NotificationBell
  count={unread}
  onCountChange={(next) => {
    setUnread(next);
    Haptics.selectionAsync();
  }}
/>
```

- Raise `count` as notifications arrive and the bell rings for each rise. It rings whoever changes the count, so play your haptic where the notification arrives.
- Pressing the bell with unread notifications calls `onCountChange(0)`. With nothing unread a press does nothing.
- Counts above `max` (default 9) show as "9+".

## Accessibility

- A button named "Notifications", or "Notifications, 3 unread". `labels` translates both.
- `disabled` blocks presses and dims the bell.
- Reduced motion, or `disableAnimation`, shows and hides the badge without motion and keeps the bell still.

Copy this directory, `hooks/use-press-scale.ts`, `hooks/use-presence.ts`, `hooks/use-reduced-motion.ts`, `primitives/roll-text.tsx`, `styles/motion.ts`, and the semantic tokens in `styles/theme.css`. The bell needs `react-native-svg`.
