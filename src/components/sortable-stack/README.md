# Sortable List

A list you reorder by touch. Long press a row, or drag its grip, and it lifts under your finger while the other rows glide out of the way. Let go and it settles into the gap. Undo puts the previous order back.

```tsx
import * as Haptics from "expo-haptics";
import { SortableList } from "./src";

<SortableList
  items={tasks}
  onItemsChange={setTasks}
  getItemLabel={(task) => task.title}
  renderItem={(task) => <TaskRow task={task} />}
  onDragStart={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)}
  onPositionChange={() => Haptics.selectionAsync()}
/>
```

- Each item needs a unique `id`. Use `items` and `onItemsChange` for controlled use, or `defaultItems` alone.
- `onItemsChange` fires once when a row drops, not on every slot it passes, so a controlled list doesn't re-render mid-drag.
- `onDragStart` and `onPositionChange` are the places for haptics. The component has no haptics dependency.
- `handle={false}` hides the grip; rows then reorder by long press only. `showUndo={false}` hides the undo button.
- Rows can be any height, and can change height with text size.
- Vertical swipes that start on a row still scroll the page. Only a long press, or a drag that starts on the grip, picks the row up.
- The list doesn't scroll its container while you drag near an edge, so it suits lists that fit on screen.

## Accessibility

- Each row is one element named by `getItemLabel`, with Move up, Move down, Move to top and Move to bottom actions. Every move is announced with the new position.
- The undo button is named "Undo reorder" and is disabled when there's nothing to undo. `labels` translates every string.
- Reduced motion, or `disableAnimation`, moves rows into place without easing or the lift.

Copy this directory, `hooks/use-reduced-motion.ts`, `styles/motion.ts`, and the semantic tokens in `styles/theme.css`. The grip and undo icons need `react-native-svg`.
