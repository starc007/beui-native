import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import {
  type AccessibilityActionEvent,
  AccessibilityInfo,
  Pressable,
  Text,
  View,
  type ViewProps,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  type SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";
import { scheduleOnRN } from "react-native-worklets";
import { useResolveClassNames } from "uniwind";
import { useReducedMotionPreference } from "../../hooks/use-reduced-motion";
import { EASE_OUT, motion } from "../../styles/motion";

export type SortableListLabels = {
  /** Spoken name of the list. */
  list: string;
  /** `{item}`, `{position}` and `{total}` are filled in. */
  moved: string;
  restored: string;
  undo: string;
  moveUp: string;
  moveDown: string;
  moveToTop: string;
  moveToBottom: string;
  /** Read after each row's name. */
  hint: string;
};

export const sortableListLabels: SortableListLabels = {
  list: "Sortable items",
  moved: "{item} moved to position {position} of {total}",
  restored: "Previous order restored",
  undo: "Undo reorder",
  moveUp: "Move up",
  moveDown: "Move down",
  moveToTop: "Move to top",
  moveToBottom: "Move to bottom",
  hint: "Long press and drag to reorder",
};

export type SortableListClassNames = {
  root?: string;
  item?: string;
  handle?: string;
  undo?: string;
};

export type SortableListProps<T extends { id: string }> = Omit<
  ViewProps,
  "children"
> & {
  /** The items in their current order, for controlled use. */
  items?: T[];
  /** The starting items when uncontrolled. */
  defaultItems?: T[];
  /** Called with the reordered items after a drag, a move action or an undo. */
  onItemsChange?: (items: T[]) => void;
  /** The row's content, drawn next to the handle. */
  renderItem: (item: T) => ReactNode;
  /** The row's spoken name, also used in move announcements. */
  getItemLabel: (item: T) => string;
  /** Called when a row lifts, the moment for a haptic. */
  onDragStart?: (item: T) => void;
  /** Called each time the lifted row takes a new slot, the place for a selection haptic. */
  onPositionChange?: (item: T, index: number) => void;
  /** Called when the row drops, with where it started and where it landed. */
  onDragEnd?: (item: T, from: number, to: number) => void;
  /** Space between rows in points. Defaults to 8. */
  gap?: number;
  /** Shows a grip on each row that drags without the long press. Defaults to true. */
  handle?: boolean;
  /** Shows an undo button under the list after a reorder. Defaults to true. */
  showUndo?: boolean;
  /** Turns off dragging, move actions and undo. */
  disabled?: boolean;
  /** Moves rows without easing, independently of the system preference. */
  disableAnimation?: boolean;
  labels?: Partial<SortableListLabels>;
  className?: string;
  classNames?: SortableListClassNames;
};

type MoveDirection = -1 | 1 | "first" | "last";

const LONG_PRESS = 220;
// Rows making room glide on a short ease-out, not a spring.
const REFLOW = { duration: 220, easing: EASE_OUT };
const LIFT_SCALE = 0.03;
// How far a lifted row may travel past either end of the list.
const OVERDRAG = 24;
// Tops the grip up to a 44-point touch area.
const HANDLE_SIZE = 44;

function fill(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

function topOf(
  id: string,
  order: string[],
  heights: Record<string, number>,
  gap: number,
) {
  "worklet";
  let top = 0;
  for (const other of order) {
    if (other === id) return top;
    const height = heights[other];
    if (height === undefined) return -1;
    top += height + gap;
  }
  return -1;
}

/**
 * A list you reorder by touch. Long press a row, or drag its grip, and it
 * lifts under the finger while the other rows glide out of its way; let go
 * and it settles into the gap. Undo puts the previous order back.
 */
export function SortableList<T extends { id: string }>({
  items: itemsProp,
  defaultItems,
  onItemsChange,
  renderItem,
  getItemLabel,
  onDragStart,
  onPositionChange,
  onDragEnd,
  gap = 8,
  handle = true,
  showUndo = true,
  disabled = false,
  disableAnimation = false,
  labels,
  className = "",
  classNames,
  accessibilityLabel,
  ...props
}: SortableListProps<T>) {
  const text = { ...sortableListLabels, ...labels };
  const reducedMotion = useReducedMotionPreference();
  const animate = !reducedMotion && !disableAnimation;

  const [internal, setInternal] = useState(defaultItems ?? []);
  const items = itemsProp ?? internal;
  // Handlers read the latest items here, ahead of the next render.
  const live = useRef(items);
  live.current = items;
  const ids = items.map((item) => item.id);

  // Row order and heights live on the UI thread, so a drag reorders the rows
  // without waiting on React; the new order is committed when the row drops.
  const order = useSharedValue(ids);
  const heights = useSharedValue<Record<string, number>>({});
  const measured = useRef<Record<string, number>>({});
  const dragging = useSharedValue("");

  const idsKey = ids.join("\n");
  useLayoutEffect(() => {
    if (!dragging.value) order.value = ids;
  }, [idsKey]);

  const [previous, setPrevious] = useState<string[] | null>(null);
  const canUndo =
    previous !== null &&
    previous.length === ids.length &&
    previous.every((id) => ids.includes(id)) &&
    previous.some((id, index) => id !== ids[index]);

  const commit = (nextIds: string[]) => {
    const byId = new Map(live.current.map((item) => [item.id, item]));
    const next = nextIds.flatMap((id) => {
      const item = byId.get(id);
      return item ? [item] : [];
    });
    // Rows can be removed mid-drag. Only publish a full permutation.
    if (next.length !== live.current.length) return;
    live.current = next;
    if (itemsProp === undefined) setInternal(next);
    onItemsChange?.(next);
  };

  const announceMove = (id: string, position: number, total: number) => {
    const item = live.current.find((candidate) => candidate.id === id);
    if (!item) return;
    AccessibilityInfo.announceForAccessibility(
      fill(text.moved, { item: getItemLabel(item), position, total }),
    );
  };

  const itemById = (id: string) =>
    live.current.find((candidate) => candidate.id === id);

  const started = (id: string) => {
    const item = itemById(id);
    if (item) onDragStart?.(item);
  };

  const stepped = (id: string, index: number) => {
    const item = itemById(id);
    if (item) onPositionChange?.(item, index);
  };

  const finished = (id: string, before: string[], after: string[]) => {
    const from = before.indexOf(id);
    const to = after.indexOf(id);
    if (before.some((other, index) => other !== after[index])) {
      setPrevious(before);
      commit(after);
      announceMove(id, to + 1, after.length);
    }
    const item = itemById(id);
    if (item) onDragEnd?.(item, from, to);
  };

  const move = (id: string, direction: MoveDirection) => {
    const current = live.current.map((item) => item.id);
    const from = current.indexOf(id);
    const to =
      direction === "first"
        ? 0
        : direction === "last"
          ? current.length - 1
          : from + direction;
    if (disabled || from < 0 || to < 0 || to >= current.length || from === to)
      return;
    const next = [...current];
    next.splice(from, 1);
    next.splice(to, 0, id);
    order.value = next;
    setPrevious(current);
    commit(next);
    announceMove(id, to + 1, next.length);
  };

  const undo = () => {
    if (disabled || !previous || !canUndo) return;
    order.value = previous;
    commit(previous);
    setPrevious(null);
    AccessibilityInfo.announceForAccessibility(text.restored);
  };

  const measure = (id: string, height: number) => {
    if (measured.current[id] === height) return;
    measured.current = { ...measured.current, [id]: height };
    heights.value = measured.current;
  };

  const listStyle = useAnimatedStyle(() => {
    let total = 0;
    let ready = true;
    for (const id of order.value) {
      const height = heights.value[id];
      if (height === undefined) ready = false;
      else total += height;
    }
    total += gap * Math.max(0, order.value.length - 1);
    // Hidden for the frame before every row is measured, so nothing stacks.
    return { height: total, opacity: ready ? 1 : 0 };
  });

  return (
    <View
      className={`w-full ${className} ${classNames?.root ?? ""}`}
      {...props}
    >
      <Animated.View
        accessibilityLabel={accessibilityLabel ?? text.list}
        style={listStyle}
      >
        {items.map((item, index) => (
          <SortableRow
            key={item.id}
            id={item.id}
            label={getItemLabel(item)}
            index={index}
            total={items.length}
            order={order}
            heights={heights}
            dragging={dragging}
            gap={gap}
            animate={animate}
            disabled={disabled}
            handle={handle}
            text={text}
            className={classNames?.item ?? ""}
            handleClassName={classNames?.handle ?? ""}
            onMeasure={measure}
            onStart={started}
            onStep={stepped}
            onFinish={finished}
            onMove={move}
          >
            {renderItem(item)}
          </SortableRow>
        ))}
      </Animated.View>
      {showUndo ? (
        <UndoButton
          label={text.undo}
          disabled={disabled || !canUndo}
          onPress={undo}
          className={classNames?.undo ?? ""}
        />
      ) : null}
    </View>
  );
}

type SortableRowProps = {
  id: string;
  label: string;
  index: number;
  total: number;
  order: SharedValue<string[]>;
  heights: SharedValue<Record<string, number>>;
  dragging: SharedValue<string>;
  gap: number;
  animate: boolean;
  disabled: boolean;
  handle: boolean;
  text: SortableListLabels;
  className: string;
  handleClassName: string;
  onMeasure: (id: string, height: number) => void;
  onStart: (id: string) => void;
  onStep: (id: string, index: number) => void;
  onFinish: (id: string, before: string[], after: string[]) => void;
  onMove: (id: string, direction: MoveDirection) => void;
  children: ReactNode;
};

function SortableRow({
  id,
  label,
  index,
  total,
  order,
  heights,
  dragging,
  gap,
  animate,
  disabled,
  handle,
  text,
  className,
  handleClassName,
  onMeasure,
  onStart,
  onStep,
  onFinish,
  onMove,
  children,
}: SortableRowProps) {
  const top = useSharedValue(0);
  const placed = useSharedValue(false);
  const active = useSharedValue(false);
  // Still dropping into place: the row stays on top and keeps its own glide.
  const settling = useSharedValue(false);
  const lift = useSharedValue(0);
  const startTop = useSharedValue(0);
  const before = useSharedValue<string[]>([]);

  // Every row not under the finger follows its slot in the shared order.
  useAnimatedReaction(
    () =>
      active.value || settling.value
        ? -1
        : topOf(id, order.value, heights.value, gap),
    (next, previousTop) => {
      if (next < 0) return;
      if (!placed.value || !animate) {
        top.value = next;
        placed.value = true;
        return;
      }
      if (next !== previousTop) top.value = withTiming(next, REFLOW);
    },
  );

  const begin = () => {
    "worklet";
    if (active.value || dragging.value) return;
    active.value = true;
    settling.value = false;
    dragging.value = id;
    startTop.value = top.value;
    before.value = order.value;
    lift.value = animate ? withSpring(1, motion.press) : 1;
    scheduleOnRN(onStart, id);
  };

  const update = (translationY: number) => {
    "worklet";
    if (!active.value) return;
    const sizes = heights.value;
    const height = sizes[id] ?? 0;
    const current = order.value;
    let span = 0;
    for (const other of current) span += (sizes[other] ?? 0) + gap;
    span -= gap;
    const y = Math.min(
      span - height + OVERDRAG,
      Math.max(-OVERDRAG, startTop.value + translationY),
    );
    top.value = y;

    // The row goes after another once its top passes halfway between the
    // two places it could take around it, so the boundary never depends on
    // the order it is reshuffling.
    const others = current.filter((other) => other !== id);
    let offset = 0;
    let target = 0;
    for (const other of others) {
      const size = sizes[other] ?? 0;
      if (y > offset + (size + gap) / 2) target += 1;
      offset += size + gap;
    }
    if (target !== current.indexOf(id)) {
      const next = [...others];
      next.splice(target, 0, id);
      order.value = next;
      scheduleOnRN(onStep, id, target);
    }
  };

  const end = () => {
    "worklet";
    if (!active.value) return;
    const final = order.value;
    const slot = topOf(id, final, heights.value, gap);
    active.value = false;
    dragging.value = "";
    if (animate) {
      settling.value = true;
      lift.value = withTiming(0, REFLOW);
      top.value = withTiming(slot, REFLOW, () => {
        settling.value = false;
      });
    } else {
      lift.value = 0;
      top.value = slot;
    }
    scheduleOnRN(onFinish, id, before.value, final);
  };

  const grip = Gesture.Pan()
    .enabled(!disabled && handle)
    .activeOffsetY([-4, 4])
    .onStart(begin)
    .onUpdate((event) => update(event.translationY))
    .onEnd(end);

  const press = Gesture.Pan()
    .enabled(!disabled)
    .activateAfterLongPress(LONG_PRESS)
    .requireExternalGestureToFail(grip)
    .onStart(begin)
    .onUpdate((event) => update(event.translationY))
    .onEnd(end);

  const rowStyle = useAnimatedStyle(() => ({
    zIndex: active.value || settling.value ? 10 : 0,
    transform: [
      { translateY: top.value },
      { scale: 1 + lift.value * LIFT_SCALE },
    ],
  }));
  const liftStyle = useAnimatedStyle(() => ({ opacity: lift.value }));

  const actions = [
    ...(index > 0
      ? [
          { name: "moveUp", label: text.moveUp },
          { name: "moveToTop", label: text.moveToTop },
        ]
      : []),
    ...(index < total - 1
      ? [
          { name: "moveDown", label: text.moveDown },
          { name: "moveToBottom", label: text.moveToBottom },
        ]
      : []),
  ];

  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    const name = event.nativeEvent.actionName;
    if (name === "moveUp") onMove(id, -1);
    else if (name === "moveDown") onMove(id, 1);
    else if (name === "moveToTop") onMove(id, "first");
    else if (name === "moveToBottom") onMove(id, "last");
  };

  return (
    <GestureDetector gesture={press}>
      <Animated.View
        accessible
        accessibilityLabel={label}
        accessibilityHint={disabled ? undefined : text.hint}
        accessibilityActions={disabled ? undefined : actions}
        onAccessibilityAction={onAccessibilityAction}
        onLayout={(event) => onMeasure(id, event.nativeEvent.layout.height)}
        className={`absolute top-0 right-0 left-0 flex-row items-center gap-1 rounded-2xl border border-border bg-background py-2 pr-3 ${handle ? "pl-1" : "pl-3"} ${className}`}
        style={rowStyle}
      >
        <Animated.View
          pointerEvents="none"
          className="absolute -inset-px rounded-2xl border border-border-strong"
          style={liftStyle}
        />
        {handle ? (
          <GestureDetector gesture={grip}>
            <View
              className={`items-center justify-center ${disabled ? "opacity-40" : ""} ${handleClassName}`}
              style={{ width: HANDLE_SIZE, height: HANDLE_SIZE }}
            >
              <GripIcon />
            </View>
          </GestureDetector>
        ) : null}
        <View className="min-w-0 flex-1">{children}</View>
      </Animated.View>
    </GestureDetector>
  );
}

function GripIcon() {
  const { color } = useResolveClassNames("text-muted");
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill={color as string}>
      {[9, 15].flatMap((cx) =>
        [5, 12, 19].map((cy) => (
          <Circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={1.6} />
        )),
      )}
    </Svg>
  );
}

function UndoButton({
  label,
  disabled,
  onPress,
  className,
}: {
  label: string;
  disabled: boolean;
  onPress: () => void;
  className: string;
}) {
  const { color } = useResolveClassNames("text-muted");
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={8}
      className={`mt-3 flex-row items-center gap-1.5 self-start rounded-full px-2 py-1.5 ${disabled ? "opacity-40" : ""} ${className}`}
    >
      <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
        <Path
          d="M9 14 4 9l5-5"
          stroke={color as string}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"
          stroke={color as string}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
      <Text className="text-xs text-muted">{label}</Text>
    </Pressable>
  );
}
