import { type ReactNode, type Ref, useEffect, useState } from "react";
import {
  Pressable,
  type PressableProps,
  StyleSheet,
  Text,
  View,
  type ViewInstance,
} from "react-native";
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useResolveClassNames } from "uniwind";
import { usePressScale } from "../../hooks/use-press-scale";
import { useReducedMotionPreference } from "../../hooks/use-reduced-motion";
import { DrawnPath, type PathSegment } from "../../primitives/drawn-path";
import { RollText } from "../../primitives/roll-text";
import { SpinGlyph } from "../../primitives/spin-glyph";
import { EASE_OUT, motion } from "../../styles/motion";

// The circle spins for a beat, as if the follow is being sent, then holds its
// check just long enough to read before opening into Following.
const LOADING_MS = 700;
const CONFIRM_MS = 480;

const HEIGHT = 36;
const GLYPH = 16;
// The glyph sits at the same spot in the circle and in the pill.
const INSET = (HEIGHT - GLYPH) / 2;
const GAP = 6;
const END = 14;
const LABEL_CLASS = "text-sm font-semibold";

const PLUS: PathSegment[] = [
  [12, 5, 12, 19],
  [5, 12, 19, 12],
];
const CHECK: PathSegment[] = [
  [5, 12.5, 9.5, 17],
  [9.5, 17, 19, 7],
];
const FADE_OUT = { duration: 120, easing: EASE_OUT };
const FADE_IN = { duration: 160, easing: EASE_OUT };
const DRAW = { duration: 260, easing: EASE_OUT };
const HIT_SLOP = { top: 6, bottom: 6, left: 6, right: 6 };

export type FollowButtonLabels = {
  /** The label while not following, and the accessible name without `name`. */
  follow: string;
  /** The label while following. */
  following: string;
  /** Accessible name when `name` is set, with a `{name}` placeholder. */
  followName: string;
};

export const followButtonLabels: FollowButtonLabels = {
  follow: "Follow",
  following: "Following",
  followName: "Follow {name}",
};

export type FollowButtonProps = Omit<
  PressableProps,
  "children" | "style" | "onPress" | "disabled"
> & {
  /** Whether the viewer is following, for controlled use. */
  following?: boolean;
  /** Whether it starts following when uncontrolled. Defaults to false. */
  defaultFollowing?: boolean;
  /** Called with the new state on each press, the place for a haptic. */
  onFollowingChange?: (following: boolean) => void;
  /** Who is being followed, for the accessible name ("Follow {name}"). */
  name?: string;
  /** Blocks presses and dims the button. Defaults to false. */
  disabled?: boolean;
  /** Switches straight to the new state, independently of the system preference. */
  disableAnimation?: boolean;
  /** The labels and accessible name, for translation. */
  labels?: Partial<FollowButtonLabels>;
  className?: string;
  ref?: Ref<ViewInstance>;
};

type Phase = "loading" | "check" | null;
type Glyph = "plus" | "spin" | "check";

/**
 * A follow toggle told in three beats: the label fades and the pill closes
 * into a circle with a spinner, the spinner gives way to a check that draws
 * itself, then the circle opens into an outlined Following pill. Pressing
 * Following unfollows at once.
 */
export function FollowButton({
  following: followingProp,
  defaultFollowing = false,
  onFollowingChange,
  name,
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
}: FollowButtonProps) {
  const text = { ...followButtonLabels, ...labels };
  const [internal, setInternal] = useState(defaultFollowing);
  const following = followingProp ?? internal;
  const reducedMotion = useReducedMotionPreference();
  const animate = !reducedMotion && !disableAnimation;
  const press = usePressScale(animate && !disabled);

  const [phase, setPhase] = useState<Phase>(null);
  // Counts follows, so each one schedules its own beats.
  const [run, setRun] = useState(0);
  const [seen, setSeen] = useState(following);
  // Any follow plays the beats, whether it came from a press or a parent.
  // Detected during render, so the circle starts in the same commit.
  if (seen !== following) {
    setSeen(following);
    if (following && animate) {
      setPhase("loading");
      setRun((value) => value + 1);
    } else {
      setPhase(null);
    }
  }

  useEffect(() => {
    if (run === 0 || !following) return;
    const check = setTimeout(() => setPhase("check"), LOADING_MS);
    const open = setTimeout(() => setPhase(null), LOADING_MS + CONFIRM_MS);
    return () => {
      clearTimeout(check);
      clearTimeout(open);
    };
  }, [following, run]);

  const [widths, setWidths] = useState<{ follow?: number; following?: number }>(
    {},
  );
  const measured =
    widths.follow !== undefined && widths.following !== undefined;
  const circle = phase !== null;
  const labelWidth = (following ? widths.following : widths.follow) ?? 0;
  const target = circle ? HEIGHT : INSET + GLYPH + GAP + labelWidth + END;
  const glyph: Glyph =
    phase === "loading" ? "spin" : following ? "check" : "plus";
  const solid = !following || circle;

  const { color: onPrimary } = useResolveClassNames("text-on-primary");
  const { color: foreground } = useResolveClassNames("text-foreground");
  const glyphColor = solid ? onPrimary : foreground;

  const width = useSharedValue(target);
  const labelOpacity = useSharedValue(circle ? 0 : 1);

  useEffect(() => {
    if (!measured) return;
    if (!animate) {
      width.value = target;
      labelOpacity.value = circle ? 0 : 1;
      return;
    }
    width.value = withSpring(target, motion.layout);
    labelOpacity.value = circle
      ? withTiming(0, FADE_OUT)
      : withDelay(80, withTiming(1, FADE_IN));
  }, [animate, circle, labelOpacity, measured, target, width]);

  const pillStyle = useAnimatedStyle(() => ({ width: width.value }));
  const labelStyle = useAnimatedStyle(() => ({
    opacity: labelOpacity.value,
  }));

  return (
    <Animated.View style={press.style} className="self-start">
      {/* Sizes both labels once, so the pill knows the widths it opens to. */}
      <View pointerEvents="none" style={styles.measure}>
        <Text
          className={LABEL_CLASS}
          onLayout={({ nativeEvent }) => {
            const follow = nativeEvent.layout.width;
            setWidths((value) => ({ ...value, follow }));
          }}
        >
          {text.follow}
        </Text>
        <Text
          className={LABEL_CLASS}
          onLayout={({ nativeEvent }) => {
            const next = nativeEvent.layout.width;
            setWidths((value) => ({ ...value, following: next }));
          }}
        >
          {text.following}
        </Text>
      </View>
      <Pressable
        {...props}
        ref={ref}
        disabled={disabled}
        hitSlop={HIT_SLOP}
        accessibilityRole="button"
        accessibilityLabel={
          accessibilityLabel ??
          (name ? text.followName.replace("{name}", name) : text.follow)
        }
        accessibilityState={{
          ...accessibilityState,
          selected: following,
          disabled,
        }}
        onPressIn={(event) => {
          press.onPressIn();
          onPressIn?.(event);
        }}
        onPressOut={(event) => {
          press.onPressOut();
          onPressOut?.(event);
        }}
        onPress={() => {
          const next = !following;
          if (followingProp === undefined) setInternal(next);
          onFollowingChange?.(next);
        }}
        className={disabled ? "opacity-50" : ""}
      >
        <Animated.View
          style={[styles.pill, pillStyle, !measured && styles.hidden]}
          className={`rounded-full ${solid ? "bg-primary" : "border border-border-strong"} ${className}`}
        >
          <View style={styles.glyph}>
            <GlyphFace visible={glyph === "plus"} animate={animate}>
              {(progress) => (
                <DrawnPath
                  segments={PLUS}
                  size={GLYPH}
                  strokeWidth={2.5}
                  color={glyphColor}
                  progress={progress}
                />
              )}
            </GlyphFace>
            <GlyphFace visible={glyph === "spin"} animate={animate}>
              {() => (
                <SpinGlyph size={GLYPH} color={glyphColor} reduce={!animate} />
              )}
            </GlyphFace>
            <GlyphFace visible={glyph === "check"} animate={animate} draws>
              {(progress) => (
                <DrawnPath
                  segments={CHECK}
                  size={GLYPH}
                  strokeWidth={2.5}
                  color={glyphColor}
                  progress={progress}
                />
              )}
            </GlyphFace>
          </View>
          <Animated.View style={[styles.label, labelStyle]}>
            {/* Follow holds while the pill closes, and Following rolls in as it opens. */}
            <RollText
              text={following && !circle ? text.following : text.follow}
              direction={following ? "up" : "down"}
              reduce={!animate}
              className={`${LABEL_CLASS} ${solid ? "text-on-primary" : "text-foreground"}`}
            />
          </Animated.View>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

/** One glyph in the shared slot. Glyphs trade places by fading and scaling. */
function GlyphFace({
  visible,
  animate,
  draws = false,
  children,
}: {
  visible: boolean;
  animate: boolean;
  /** Draws the stroke on each time it appears. */
  draws?: boolean;
  children: (progress: SharedValue<number>) => ReactNode;
}) {
  const shown = useSharedValue(visible ? 1 : 0);
  const progress = useSharedValue(1);

  useEffect(() => {
    if (!animate) {
      shown.value = visible ? 1 : 0;
      progress.value = 1;
      return;
    }
    shown.value = withTiming(visible ? 1 : 0, visible ? FADE_IN : FADE_OUT);
    if (draws && visible) {
      progress.value = 0;
      progress.value = withDelay(40, withTiming(1, DRAW));
    }
  }, [animate, draws, progress, shown, visible]);

  const style = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ scale: 0.6 + 0.4 * shown.value }],
  }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      {children(progress)}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Wide enough that neither label wraps while it is measured.
  measure: {
    position: "absolute",
    top: 0,
    left: 0,
    width: 600,
    opacity: 0,
    flexDirection: "row",
    alignItems: "flex-start",
  },
  pill: { height: HEIGHT, overflow: "hidden", justifyContent: "center" },
  hidden: { opacity: 0 },
  glyph: {
    position: "absolute",
    left: INSET,
    top: INSET,
    width: GLYPH,
    height: GLYPH,
  },
  label: { position: "absolute", left: INSET + GLYPH + GAP, right: 0 },
});
