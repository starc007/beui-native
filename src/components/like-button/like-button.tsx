import { type Ref, useEffect, useState } from "react";
import {
  Pressable,
  type PressableProps,
  StyleSheet,
  View,
  type ViewInstance,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { useResolveClassNames } from "uniwind";
import { usePressScale } from "../../hooks/use-press-scale";
import { useReducedMotionPreference } from "../../hooks/use-reduced-motion";
import { RollText } from "../../primitives/roll-text";
import { SparkBurst } from "../../primitives/spark-burst";
import { EASE_OUT, motion } from "../../styles/motion";

const HEART =
  "M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z";
const ICON = 18;
const BLOOM = { duration: 320, easing: EASE_OUT };
const DRAIN = { duration: 180, easing: EASE_OUT };
// Tops a 36-point pill up to a 48-point touch area.
const HIT_SLOP = { top: 6, bottom: 6, left: 6, right: 6 };

export type LikeButtonLabels = {
  /** Accessible name of the button. */
  like: string;
};

export const likeButtonLabels: LikeButtonLabels = { like: "Like" };

export type LikeButtonProps = Omit<
  PressableProps,
  "children" | "style" | "onPress" | "disabled"
> & {
  /** Whether the viewer has liked it, for controlled use. */
  liked?: boolean;
  /** Whether it starts liked when uncontrolled. Defaults to false. */
  defaultLiked?: boolean;
  /** Called with the new state on each press, the place for a haptic. */
  onLikedChange?: (liked: boolean) => void;
  /** Likes from everyone else. The viewer's own like is added on top. Omit to hide the count. */
  count?: number;
  /** Blocks presses and dims the button. Defaults to false. */
  disabled?: boolean;
  /** Changes state without motion, independently of the system preference. */
  disableAnimation?: boolean;
  /** The accessible name, for translation. */
  labels?: Partial<LikeButtonLabels>;
  className?: string;
  ref?: Ref<ViewInstance>;
};

/**
 * A heart toggle. Liking dips the heart, blooms its fill out from the centre
 * and throws a ring of sparks while the count rolls up; unliking drains the
 * fill and rolls the count back down.
 */
export function LikeButton({
  liked: likedProp,
  defaultLiked = false,
  onLikedChange,
  count,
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
}: LikeButtonProps) {
  const text = { ...likeButtonLabels, ...labels };
  const [internal, setInternal] = useState(defaultLiked);
  const liked = likedProp ?? internal;
  const reducedMotion = useReducedMotionPreference();
  const animate = !reducedMotion && !disableAnimation;
  // Each like gets its own burst; 0 means none has played yet.
  const [burst, setBurst] = useState(0);
  const press = usePressScale(animate && !disabled);

  const { color: rose } = useResolveClassNames("text-rose-500");
  const { color: muted } = useResolveClassNames("text-muted");

  const fill = useSharedValue(liked ? 1 : 0);
  const dip = useSharedValue(1);

  useEffect(() => {
    if (!animate) {
      fill.value = liked ? 1 : 0;
      return;
    }
    fill.value = withTiming(liked ? 1 : 0, liked ? BLOOM : DRAIN);
    if (liked) {
      // A quick dip, sprung back: the heart takes the press.
      dip.value = 0.7;
      dip.value = withSpring(1, motion.press);
    }
  }, [animate, dip, fill, liked]);

  const heartStyle = useAnimatedStyle(() => ({
    transform: [{ scale: dip.value }],
  }));
  const fillStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, fill.value * 3),
    transform: [{ scale: fill.value }],
  }));

  const total = count === undefined ? undefined : count + (liked ? 1 : 0);

  return (
    <Animated.View style={press.style} className="self-start">
      <Pressable
        {...props}
        ref={ref}
        disabled={disabled}
        hitSlop={HIT_SLOP}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? text.like}
        accessibilityState={{
          ...accessibilityState,
          selected: liked,
          disabled,
        }}
        accessibilityValue={
          total === undefined ? undefined : { text: String(total) }
        }
        onPressIn={(event) => {
          press.onPressIn();
          onPressIn?.(event);
        }}
        onPressOut={(event) => {
          press.onPressOut();
          onPressOut?.(event);
        }}
        onPress={() => {
          const next = !liked;
          if (likedProp === undefined) setInternal(next);
          if (next && animate) setBurst((value) => value + 1);
          onLikedChange?.(next);
        }}
        className={`h-9 flex-row items-center gap-1.5 rounded-full px-3 ${disabled ? "opacity-50" : ""} ${className}`}
      >
        <View style={styles.icon}>
          <SparkBurst
            id={burst}
            color={rose}
            distance={17}
            ring
            ringSize={ICON}
          />
          <Animated.View style={[styles.icon, heartStyle]}>
            <Svg width={ICON} height={ICON} viewBox="0 0 24 24" fill="none">
              <Path
                d={HEART}
                stroke={liked ? rose : muted}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
            <Animated.View style={[StyleSheet.absoluteFill, fillStyle]}>
              <Svg width={ICON} height={ICON} viewBox="0 0 24 24">
                <Path
                  d={HEART}
                  fill={rose}
                  stroke={rose}
                  strokeWidth={2}
                  strokeLinejoin="round"
                />
              </Svg>
            </Animated.View>
          </Animated.View>
        </View>
        {total === undefined ? null : (
          <RollText
            text={String(total)}
            direction={liked ? "up" : "down"}
            reduce={!animate}
            className={`text-sm font-medium ${liked ? "text-rose-500" : "text-muted"}`}
          />
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  icon: {
    width: ICON,
    height: ICON,
    alignItems: "center",
    justifyContent: "center",
  },
});
