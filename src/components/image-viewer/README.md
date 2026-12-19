# Image Viewer

A grid of thumbnails that open into a full-screen viewer. The tapped photo grows out of its thumbnail, its crop opening up into the whole image. Pinch, double tap or pan to zoom, swipe across to page, and pull the photo up or down to close it back into its place.

```tsx
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ImageViewer } from "./src";

const insets = useSafeAreaInsets();

<ImageViewer
  images={[
    { id: "lake", source: { uri: lakeUrl }, width: 1200, height: 800, alt: "A lakeside cabin" },
  ]}
  topInset={insets.top}
  bottomInset={insets.bottom}
/>
```

- Each image needs an `id`, a `source` and an `alt`. Give `width` and `height` when you know them; otherwise they're read from the image, and the open frame adjusts once they arrive.
- `columns`, `gap`, `thumbnailAspectRatio` and `thumbnailRadius` shape the grid. The open image rounds off from the same radius.
- Closing always lands on the thumbnail of the image showing, even after paging, and starts from wherever the photo is drawn: zoomed, pulled or both.
- A zoomed photo pans with momentum and stops at its edges. Paging and closing only work at normal zoom.
- A single tap hides or shows the counter and close button.
- `onOpenChange` gets the index on open and `null` once the close has finished. `onIndexChange` fires as you page.

## Accessibility

- Each thumbnail is an image button named by its `alt`.
- The open viewer is one adjustable element: swipe up or down with VoiceOver to page, and its value reads "2 of 6". The escape gesture closes it, as does the Android back button.
- The close button is named "Close" and has a 44-point touch area. `labels` translates every string.
- Reduced motion, or `disableAnimation`, opens and closes with a fade instead of the grow.

Copy this directory, `hooks/use-reduced-motion.ts`, `primitives/overlay.tsx`, `styles/motion.ts`, and the semantic tokens in `styles/theme.css`. The close icon needs `react-native-svg`, and the overlay needs `react-native-screens`.
