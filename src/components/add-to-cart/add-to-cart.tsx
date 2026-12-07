import { type ReactNode, type Ref, useEffect, useState } from "react";
import {
  type ColorValue,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewInstance,
  type ViewProps,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { useResolveClassNames } from "uniwind";
import { usePresence } from "../../hooks/use-presence";
import { useReducedMotionPreference } from "../../hooks/use-reduced-motion";
import { RollText } from "../../primitives/roll-text";
import { EASE_OUT, motion } from "../../styles/motion";

const BAG = [
  "M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z",
  "M3 6h18",
  "M16 10a4 4 0 0 1-8 0",
];
const MINUS = ["M5 12h14"];
const PLUS = ["M5 12h14", "M12 5v14"];
const TRASH = [
  "M3 6h18",
  "M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6",
  "M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2",
];
const ICON = 16;
const HEIGHT = 40;
const STEP = 32;
const COUNT = 32;
const GAP = 4;
// One step button each side of the count, inside a 4-point inset.
const STEPPER_WIDTH = GAP + STEP + GAP + COUNT + GAP + STEP + GAP;
// The controls start this far toward the centre, so the stepper unfolds out
// of the spot the label left, and folds back into it.
const SPREAD = 10;
const EXIT = { duration: 140, easing: EASE_OUT };

export type AddToCartLabels = {
  /** The add button's label. */
  add: string;
  /** Accessible name of the plus button. */
  increase: string;
  /** Accessible name of the minus button. */
  decrease: string;
  /** Accessible name of the minus button at a quantity of 1. */
  remove: string;
  /** Spoken quantity, with a `{count}` placeholder. */
  quantity: string;
};

export const addToCartLabels: AddToCartLabels = {
  add: "Add to cart",
  increase: "Add one",
  decrease: "Remove one",
  remove: "Remove from cart",
  quantity: "{count} in cart",
};

export type AddToCartProps = Omit<ViewProps, "children"> & {
  /** Items in the cart, for controlled use. 0 shows the add button. */
  quantity?: number;
  /** The initial quantity when uncontrolled. Defaults to 0. */
  defaultQuantity?: number;
  /** Called with each new quantity, the place for a haptic. */
  onQuantityChange?: (quantity: number) => void;
  /** Most items one cart line can hold. Defaults to 99. */
  max?: number;
  /** Blocks adding and stepping, and dims the button. Defaults to false. */
  disabled?: boolean;
  /** Swaps faces without motion, independently of the system preference. */
  disableAnimation?: boolean;
  /** The labels and accessible names, for translation. */
  labels?: Partial<AddToCartLabels>;
  className?: string;
  ref?: Ref<ViewInstance>;
};

/**
 * An add to cart button that morphs into a quantity stepper: the pill
 * resizes, the label fades away, and minus and plus open out from the centre
 * around a rolling count. At 1 the minus turns into a bin, and removing the
 * last item folds the stepper back into the button.
 */
export function AddToCart({
  quantity: quantityProp,
  defaultQuantity = 0,
  onQuantityChange,
  max = 99,
  disabled = false,
  disableAnimation = false,
  labels,
  className = "",
  style,
  ref,
  ...props
}: AddToCartProps) {
  const text = { ...addToCartLabels, ...labels };
  const [internal, setInternal] = useState(defaultQuantity);
  const quantity = quantityProp ?? internal;
  const reducedMotion = useReducedMotionPreference();
  const animate = !reducedMotion && !disableAnimation;
  const inCart = quantity > 0;
  const [direction, setDirection] = useState<"up" | "down">("up");
  const [addWidth, setAddWidth] = useState<number>();

  const { color: onPrimary } = useResolveClassNames("text-on-primary");

  const change = (next: number) => {
    const clamped = Math.max(0, Math.min(max, next));
    if (clamped === quantity) return;
    setDirection(clamped > quantity ? "up" : "down");
    if (quantityProp === undefined) setInternal(clamped);
    onQuantityChange?.(clamped);
  };

  const target = inCart ? STEPPER_WIDTH : addWidth;
  const width = useSharedValue(target ?? 0);
  const stepper = useSharedValue(inCart ? 1 : 0);

  useEffect(() => {
    if (target === undefined) return;
    width.value = animate ? withSpring(target, motion.swap) : target;
  }, [animate, target, width]);

  useEffect(() => {
    const on = inCart ? 1 : 0;
    if (!animate) {
      stepper.value = on;
      return;
    }
    stepper.value = on ? withSpring(1, motion.swap) : withTiming(0, EXIT);
  }, [animate, inCart, stepper]);

  const pillStyle = useAnimatedStyle(() => ({ width: width.value }));
  const addStyle = useAnimatedStyle(() => ({
    opacity: 1 - Math.min(1, stepper.value),
    transform: [{ scale: animate ? 1 - 0.08 * stepper.value : 1 }],
  }));
  const countStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, stepper.value),
  }));
  const leftStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, stepper.value),
    transform: [{ translateX: animate ? SPREAD * (1 - stepper.value) : 0 }],
  }));
  const rightStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, stepper.value),
    transform: [{ translateX: animate ? -SPREAD * (1 - stepper.value) : 0 }],
  }));

  return (
    <View
      {...props}
      ref={ref}
      style={style}
      className={`self-start ${disabled ? "opacity-50" : ""} ${className}`}
    >
      {/* Sizes the add face once, so the pill knows the width it returns to. */}
      <View pointerEvents="none" style={styles.measure}>
        <View
          className="flex-row items-center gap-2 px-5"
          onLayout={({ nativeEvent }) => setAddWidth(nativeEvent.layout.width)}
        >
          <View style={{ width: ICON }} />
          <Text className="text-sm font-semibold">{text.add}</Text>
        </View>
      </View>
      <Animated.View
        style={[
          styles.pill,
          pillStyle,
          addWidth === undefined && styles.hidden,
        ]}
        className="rounded-full bg-primary"
      >
        {/* Keeps its own width while the pill narrows, so the label never squeezes. */}
        <Animated.View
          style={[styles.face, { width: addWidth }, addStyle]}
          pointerEvents={inCart ? "none" : "auto"}
        >
          <Pressable
            disabled={disabled || inCart}
            accessibilityRole="button"
            accessibilityLabel={text.add}
            accessibilityElementsHidden={inCart}
            importantForAccessibility={inCart ? "no-hide-descendants" : "auto"}
            onPress={() => change(1)}
            className="h-full flex-row items-center justify-center gap-2 px-5"
          >
            <Icon paths={BAG} color={onPrimary} />
            <Text
              numberOfLines={1}
              className="text-sm font-semibold text-on-primary"
            >
              {text.add}
            </Text>
          </Pressable>
        </Animated.View>
        <View
          pointerEvents={inCart ? "box-none" : "none"}
          accessibilityElementsHidden={!inCart}
          importantForAccessibility={inCart ? "auto" : "no-hide-descendants"}
          style={styles.stepper}
        >
          <Animated.View style={leftStyle}>
            <StepButton
              label={quantity === 1 ? text.remove : text.decrease}
              disabled={disabled}
              onPress={() => change(quantity - 1)}
            >
              <IconSwap
                id={quantity <= 1 ? "trash" : "minus"}
                color={onPrimary}
                animate={animate}
              />
            </StepButton>
          </Animated.View>
          <Animated.View
            style={[styles.count, countStyle]}
            accessible
            accessibilityLiveRegion="polite"
            accessibilityLabel={text.quantity.replace(
              "{count}",
              String(quantity),
            )}
          >
            <RollText
              text={String(Math.max(1, quantity))}
              direction={direction}
              reduce={!animate}
              className="text-center text-sm font-semibold text-on-primary"
            />
          </Animated.View>
          <Animated.View style={rightStyle}>
            <StepButton
              label={text.increase}
              disabled={disabled || quantity >= max}
              onPress={() => change(quantity + 1)}
            >
              <Icon paths={PLUS} color={onPrimary} />
            </StepButton>
          </Animated.View>
        </View>
      </Animated.View>
    </View>
  );
}

function StepButton({
  label,
  disabled,
  onPress,
  children,
}: {
  label: string;
  disabled: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      className={`size-8 items-center justify-center rounded-full active:bg-white/15 ${disabled ? "opacity-50" : ""}`}
    >
      {children}
    </Pressable>
  );
}

/** The minus and the bin trade places by rolling through the slot. */
function IconSwap({
  id,
  color,
  animate,
}: {
  id: "minus" | "trash";
  color: ColorValue | undefined;
  animate: boolean;
}) {
  const items = usePresence(id, id, () => (animate ? EXIT.duration + 40 : 0));
  return (
    <View style={styles.icon}>
      {items.map((item) => (
        <SwapLayer
          key={item.key}
          appear={item.appear}
          exiting={item.exiting}
          animate={animate}
        >
          <Icon paths={item.value === "trash" ? TRASH : MINUS} color={color} />
        </SwapLayer>
      ))}
    </View>
  );
}

function SwapLayer({
  appear,
  exiting,
  animate,
  children,
}: {
  appear: boolean;
  exiting: boolean;
  animate: boolean;
  children: ReactNode;
}) {
  // 0 waits below, 1 rests, 2 has risen away.
  const place = useSharedValue(appear && animate ? 0 : 1);
  useEffect(() => {
    if (!animate) {
      place.value = exiting ? 2 : 1;
      return;
    }
    place.value = exiting ? withTiming(2, EXIT) : withSpring(1, motion.swap);
  }, [animate, exiting, place]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - Math.abs(1 - place.value)),
    transform: [{ translateY: (1 - place.value) * 6 }],
  }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      {children}
    </Animated.View>
  );
}

function Icon({
  paths,
  color,
}: {
  paths: string[];
  color: ColorValue | undefined;
}) {
  return (
    <Svg width={ICON} height={ICON} viewBox="0 0 24 24" fill="none">
      {paths.map((d) => (
        <Path
          key={d}
          d={d}
          stroke={color}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  );
}

const styles = StyleSheet.create({
  // Wide enough that the label never wraps while it is measured.
  measure: {
    position: "absolute",
    top: 0,
    left: 0,
    width: 600,
    opacity: 0,
    flexDirection: "row",
    alignItems: "flex-start",
  },
  pill: { height: HEIGHT, overflow: "hidden" },
  hidden: { opacity: 0 },
  face: { position: "absolute", top: 0, bottom: 0, left: 0 },
  stepper: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    width: STEPPER_WIDTH,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: GAP,
    gap: GAP,
  },
  count: { width: COUNT, alignItems: "center" },
  icon: { width: ICON, height: ICON },
});
