import { type Ref, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Pressable,
  type PressableProps,
  StyleSheet,
  View,
  type ViewInstance,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { useResolveClassNames } from "uniwind";
import { usePressScale } from "../../hooks/use-press-scale";
import { useReducedMotionPreference } from "../../hooks/use-reduced-motion";
import { CopyGlyph } from "../../primitives/agent-icons";
import { DrawnPath, type PathSegment } from "../../primitives/drawn-path";
import { RollText } from "../../primitives/roll-text";
import { EASE_OUT } from "../../styles/motion";

const ICON = 16;
const CHECK: PathSegment[] = [
  [5, 12.5, 9.5, 17],
  [9.5, 17, 19, 7],
];
// Faces swap fast so the slot never shows empty.
const SWAP = { duration: 120, easing: EASE_OUT };
// The check's stroke draws a beat after it starts to appear.
const DRAW = { duration: 280, easing: EASE_OUT };
const HIT_SLOP = { top: 6, bottom: 6, left: 6, right: 6 };

export type CopyButtonLabels = {
  /** The label and accessible name. */
  copy: string;
  /** The label while copied, also announced to screen readers. */
  copied: string;
};

export const copyButtonLabels: CopyButtonLabels = {
  copy: "Copy",
  copied: "Copied",
};

export type CopyButtonProps = Omit<
  PressableProps,
  "children" | "style" | "onPress" | "disabled"
> & {
  /**
   * Writes to the clipboard, such as `() => Clipboard.setStringAsync(text)`
   * from expo-clipboard. The button confirms once it returns, or once its
   * promise resolves; a rejected promise shows nothing.
   */
  onCopy: () => unknown;
  /** How long the copied state holds, in milliseconds. Defaults to 1600. */
  timeout?: number;
  /** Shows Copy or Copied next to the icon. Icon only when false. Defaults to false. */
  showLabel?: boolean;
  /** Blocks presses and dims the button. Defaults to false. */
  disabled?: boolean;
  /** Swaps icons without motion, independently of the system preference. */
  disableAnimation?: boolean;
  /** The labels, for translation. */
  labels?: Partial<CopyButtonLabels>;
  className?: string;
  ref?: Ref<ViewInstance>;
};

/**
 * Copies and confirms: the button tints, the copy icon shrinks away as a check
 * scales in and draws its stroke, and with a label the word rolls to Copied.
 * It settles back after `timeout`.
 */
export function CopyButton({
  onCopy,
  timeout = 1600,
  showLabel = false,
  disabled = false,
  disableAnimation = false,
  labels,
  className = "",
  accessibilityLabel,
  accessibilityState,
  onPressIn,
  onPressOut,
  ref,
  ...props
}: CopyButtonProps) {
  const text = { ...copyButtonLabels, ...labels };
  const [copied, setCopied] = useState(false);
  const reducedMotion = useReducedMotionPreference();
  const animate = !reducedMotion && !disableAnimation;
  const press = usePressScale(animate && !disabled);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mounted = useRef(true);

  const { color: success } = useResolveClassNames("text-success");
  const { color: muted } = useResolveClassNames("text-muted");

  const swap = useSharedValue(0);
  const draw = useSharedValue(0);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimeout(timer.current);
    };
  }, []);

  useEffect(() => {
    if (!animate) {
      swap.value = copied ? 1 : 0;
      draw.value = copied ? 1 : 0;
      return;
    }
    swap.value = withTiming(copied ? 1 : 0, SWAP);
    draw.value = copied
      ? withDelay(60, withTiming(1, DRAW))
      : withTiming(0, SWAP);
  }, [animate, copied, draw, swap]);

  const copyStyle = useAnimatedStyle(() => ({
    opacity: 1 - swap.value,
    transform: [{ scale: 1 - 0.4 * swap.value }],
  }));
  const checkStyle = useAnimatedStyle(() => ({
    opacity: swap.value,
    transform: [{ scale: 0.6 + 0.4 * swap.value }],
  }));

  const confirm = () => {
    if (!mounted.current) return;
    setCopied(true);
    AccessibilityInfo.announceForAccessibility(text.copied);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), timeout);
  };

  return (
    <Animated.View style={press.style} className="self-start">
      <Pressable
        {...props}
        ref={ref}
        disabled={disabled}
        hitSlop={HIT_SLOP}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? text.copy}
        accessibilityState={{ ...accessibilityState, disabled }}
        onPressIn={(event) => {
          press.onPressIn();
          onPressIn?.(event);
        }}
        onPressOut={(event) => {
          press.onPressOut();
          onPressOut?.(event);
        }}
        onPress={() => {
          const result = onCopy();
          if (result instanceof Promise) result.then(confirm, () => {});
          else confirm();
        }}
        className={`h-9 flex-row items-center gap-1.5 rounded-full border ${showLabel ? "pr-3.5 pl-3" : "w-9 justify-center"} ${
          copied ? "border-success/30 bg-success/10" : "border-border-strong"
        } ${disabled ? "opacity-50" : ""} ${className}`}
      >
        <View style={styles.icon}>
          <Animated.View style={[styles.face, copyStyle]}>
            <CopyGlyph size={ICON} color={muted} />
          </Animated.View>
          <Animated.View style={[styles.face, checkStyle]}>
            <DrawnPath
              segments={CHECK}
              size={ICON}
              strokeWidth={2.5}
              color={success}
              progress={draw}
            />
          </Animated.View>
        </View>
        {showLabel ? (
          <RollText
            text={copied ? text.copied : text.copy}
            reduce={!animate}
            className={`text-sm font-medium ${copied ? "text-success" : "text-muted"}`}
          />
        ) : null}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  icon: { width: ICON, height: ICON },
  face: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
  },
});
