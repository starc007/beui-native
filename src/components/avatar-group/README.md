# Avatar Group

Overlapping avatars. Hold the row and slide your finger along it: the avatar under it lifts, the others part around it, and its name shows above. Tap an avatar to see its name for a moment. Tap the +N button to see everyone in a sheet.

```tsx
import { AvatarGroup } from "./src";

<AvatarGroup
  members={[
    { id: "maya", name: "Maya Chen", src: mayaUrl },
    { id: "kai", name: "Kai Moreno" },
  ]}
  max={4}
  size="lg"
  onScrub={(member) => member && Haptics.selectionAsync()}
/>
```

- `max` avatars show before the rest collapse into +N. `size` is `sm` (28), `md` (36) or `lg` (44).
- Without `src`, or when the image fails, the avatar shows initials.
- Sliding only starts after a short hold, so a scroll that begins on the row still scrolls. `onScrub` fires with each member the finger lands on, and with `null` on release, for a selection haptic.
- +N opens a sheet listing everyone. Pass `onMemberPress` to make its rows buttons, `topInset` and `bottomInset` to keep it clear of the status bar and home indicator, or `onOverflowPress` to show your own UI instead.
- `Avatar` is exported for single avatars.
- Leave room above the row for the name.

## Accessibility

- Each avatar is an image named by the member. The +N button reads "Show 6 more members" and has a 44-point touch area.
- Names and parting are visual only; screen readers get the names from the avatars and the sheet.
- Reduced motion, or `disableAnimation`, drops the lift and parting and just fades the name.

Copy this directory, `components/bottom-sheet`, `hooks/use-press-scale.ts`, `hooks/use-reduced-motion.ts`, `styles/motion.ts`, and the semantic tokens in `styles/theme.css`.
