import { type Ref, useEffect, useState } from "react";
import {
  type ColorValue,
  Pressable,
  type PressableProps,
  StyleSheet,
  Text,
  View,
  type ViewInstance,
} from "react-native";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { useResolveClassNames } from "uniwind";
import { usePresence } from "../../hooks/use-presence";
import { usePressScale } from "../../hooks/use-press-scale";
import { useReducedMotionPreference } from "../../hooks/use-reduced-motion";
import { RollText } from "../../primitives/roll-text";
import { EASE_OUT, motion } from "../../styles/motion";

const ARROW = "M9 18v-6H5l7-7 7 7h-4v6H9z";
const ICON = 18;
// The fill rises like a level and drains a little faster than it rises.
const RISE = { duration: 340, easing: EASE_OUT };
const DRAIN = { duration: 240, easing: EASE_OUT };
const EXIT = { duration: 160, easing: EASE_OUT };
const FLOAT = { duration: 600, easing: EASE_OUT };
const HIT_SLOP = { top: 6, bottom: 6, left: 6, right: 6 };

export type UpvoteButtonLabels = {
  /** Accessible name of the button. */
  upvote: string;
};

export const upvoteButtonLabels: UpvoteButtonLabels = { upvote: "Upvote" };

export type UpvoteButtonOrientation = "vertical" | "horizontal";

export type UpvoteButtonProps = Omit<
  PressableProps,
  "children" | "style" | "onPress" | "disabled"
> & {
  /** Whether the viewer has voted, for controlled use. */
  voted?: boolean;
  /** Whether it starts voted when uncontrolled. Defaults to false. */
  defaultVoted?: boolean;
  /** Called with the new state on each press, the place for a haptic. */
  onVotedChange?: (voted: boolean) => void;
  /** Votes from everyone else. The viewer's own vote is added on top. */
  count: number;
  /** Stacks the arrow above the count, or puts them side by side. Defaults to `vertical`. */
  orientation?: UpvoteButtonOrientation;
  /** Blocks presses and dims the button. Defaults to false. */
  disabled?: boolean;
  /** Changes state without motion, independently of the system preference. */
  disableAnimation?: boolean;
  /** The accessible name, for translation. */
  labels?: Partial<UpvoteButtonLabels>;
  className?: string;
  ref?: Ref<ViewInstance>;
};

/**
 * A vote toggle where the vote rises through the button: the button fills
 * with colour from the bottom, the arrow shoots out the top as a filled one
 * rises in behind it, a +1 floats away and the count rolls up. Taking the
 * vote back drains the fill and runs it all downward.
 */
export function UpvoteButton({
  voted: votedProp,
  defaultVoted = false,
  onVotedChange,
  count,
  orientation = "vertical",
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
}: UpvoteButtonProps) {
  const text = { ...upvoteButtonLabels, ...labels };
  const [internal, setInternal] = useState(defaultVoted);
  const voted = votedProp ?? internal;
  const reducedMotion = useReducedMotionPreference();
  const animate = !reducedMotion && !disableAnimation;
  const press = usePressScale(animate && !disabled);
  const vertical = orientation === "vertical";
  // Counts toggles, so each one swaps the arrow; votes alone float a +1.
  const [toggles, setToggles] = useState(0);
  const [seen, setSeen] = useState(voted);
  const [floats, setFloats] = useState(0);
  if (seen !== voted) {
    setSeen(voted);
    setToggles((value) => value + 1);
    if (voted && animate) setFloats((value) => value + 1);
  }

  const { color: onPrimary } = useResolveClassNames("text-on-primary");
  const { color: foreground } = useResolveClassNames("text-foreground");

  const fill = useSharedValue(voted ? 1 : 0);
  useEffect(() => {
    fill.value = animate
      ? withTiming(voted ? 1 : 0, voted ? RISE : DRAIN)
      : voted
        ? 1
        : 0;
  }, [animate, fill, voted]);
  const fillStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: fill.value }],
  }));

  const arrows = usePresence(String(toggles), voted, () =>
    animate ? EXIT.duration + 40 : 0,
  );

  return (
    <Animated.View style={press.style} className="self-start">
      <FloatingOne id={floats} />
      <Pressable
        {...props}
        ref={ref}
        disabled={disabled}
        hitSlop={HIT_SLOP}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? text.upvote}
        accessibilityState={{
          ...accessibilityState,
          selected: voted,
          disabled,
        }}
        accessibilityValue={{ text: String(count + (voted ? 1 : 0)) }}
        onPressIn={(event) => {
          press.onPressIn();
          onPressIn?.(event);
        }}
        onPressOut={(event) => {
          press.onPressOut();
          onPressOut?.(event);
        }}
        onPress={() => {
          const next = !voted;
          if (votedProp === undefined) setInternal(next);
          onVotedChange?.(next);
        }}
        className={`items-center justify-center overflow-hidden border ${
          vertical
            ? "min-w-12 gap-0.5 rounded-2xl px-2.5 py-2"
            : "h-9 flex-row gap-1.5 rounded-full pr-3.5 pl-2.5"
        } ${voted ? "border-primary" : "border-border-strong"} ${disabled ? "opacity-50" : ""} ${className}`}
      >
        {/* The fill: rises from the bottom on a vote, drains back down. */}
        <Animated.View
          pointerEvents="none"
          style={[styles.fill, fillStyle]}
          className="bg-primary"
        />
        <View style={styles.slot}>
          {arrows.map((item) => (
            <ArrowLayer
              key={item.key}
              filled={item.value}
              appear={item.appear}
              exiting={item.exiting}
              // A vote sends arrows upward; taking it back runs them down.
              direction={voted ? 1 : -1}
              animate={animate}
              color={voted ? onPrimary : foreground}
            />
          ))}
        </View>
        <RollText
          text={String(count + (voted ? 1 : 0))}
          direction={voted ? "up" : "down"}
          reduce={!animate}
          className={`text-sm font-semibold ${voted ? "text-on-primary" : "text-foreground"}`}
        />
      </Pressable>
    </Animated.View>
  );
}

function ArrowLayer({
  filled,
  appear,
  exiting,
  direction,
  animate,
  color,
}: {
  filled: boolean;
  appear: boolean;
  exiting: boolean;
  direction: number;
  animate: boolean;
  color: ColorValue | undefined;
}) {
  // 1 rests in the slot; 0 waits below (or above), 2 has left.
  const place = useSharedValue(appear && animate ? 0 : 1);

  useEffect(() => {
    if (!animate) {
      place.value = exiting ? 2 : 1;
      return;
    }
    place.value = exiting ? withTiming(2, EXIT) : withSpring(1, motion.swap);
  }, [animate, exiting, place]);

  const style = useAnimatedStyle(() => ({
    opacity: animate ? 1 : place.value === 1 ? 1 : 0,
    transform: [{ translateY: (1 - place.value) * ICON * 1.1 * direction }],
  }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Svg width={ICON} height={ICON} viewBox="0 0 24 24">
        <Path
          d={ARROW}
          fill={filled ? color : "none"}
          stroke={color}
          strokeWidth={2}
          strokeLinejoin="round"
        />
      </Svg>
    </Animated.View>
  );
}

/** The +1 that floats up and away above the button on each vote. */
function FloatingOne({ id }: { id: number }) {
  if (id === 0) return null;
  return <Float key={id} />;
}

function Float() {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(1, FLOAT);
  }, [progress]);
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.3, 1], [0, 1, 0]),
    transform: [{ translateY: 4 - 22 * progress.value }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[styles.float, style]}>
      <Text className="text-xs font-semibold text-primary">+1</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    transformOrigin: "bottom",
  },
  slot: { width: ICON, height: ICON, overflow: "hidden" },
  float: {
    position: "absolute",
    top: -6,
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 1,
  },
});
