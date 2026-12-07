import { type ReactNode, type Ref, useEffect, useState } from "react";
import {
  type ColorValue,
  Pressable,
  type PressableProps,
  StyleSheet,
  View,
  type ViewInstance,
} from "react-native";
import Animated, {
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { useResolveClassNames } from "uniwind";
import { usePressScale } from "../../hooks/use-press-scale";
import { useReducedMotionPreference } from "../../hooks/use-reduced-motion";
import { DrawnPath, type PathSegment } from "../../primitives/drawn-path";
import { EASE_IN, EASE_OUT, motion } from "../../styles/motion";

const SPEAKER = "M11 5L6 9H3v6h3l5 4V5z";
const INNER = "M15.5 8.5a5 5 0 0 1 0 7";
const OUTER = "M18.5 5.5a9.5 9.5 0 0 1 0 13";
const SLASH: PathSegment[] = [[3, 3, 21, 21]];
const ICON = 20;
const UNIT = ICON / 24;

// Waves fold back into the speaker quickly; they spring back out.
const FOLD = { duration: 160, easing: EASE_IN };
const CUT = { duration: 220, easing: EASE_OUT };
// One wave waits for the next, so sound reads as draining into the speaker
// (outer first) or spreading out of it (inner first).
const STAGGER = 70;
// The slash cuts once the waves have gone, and lifts before they return.
const CUT_DELAY = 120;
const RECOIL = { duration: 150, easing: EASE_OUT };
const PUMP = { duration: 170, easing: EASE_OUT };
const RIPPLE = { duration: 600, easing: EASE_OUT };
const HIT_SLOP = { top: 4, bottom: 4, left: 4, right: 4 };

export type MuteToggleLabels = {
  /** Accessible name of the toggle. */
  mute: string;
};

export const muteToggleLabels: MuteToggleLabels = { mute: "Mute" };

export type MuteToggleProps = Omit<
  PressableProps,
  "children" | "style" | "onPress" | "disabled"
> & {
  /** Whether sound is muted, for controlled use. */
  muted?: boolean;
  /** Whether it starts muted when uncontrolled. Defaults to false. */
  defaultMuted?: boolean;
  /** Called with the new state on each press, the place for a haptic. */
  onMutedChange?: (muted: boolean) => void;
  /** Blocks presses and dims the toggle. Defaults to false. */
  disabled?: boolean;
  /** Changes state without motion, independently of the system preference. */
  disableAnimation?: boolean;
  /** The accessible name, for translation. */
  labels?: Partial<MuteToggleLabels>;
  className?: string;
  ref?: Ref<ViewInstance>;
};

/**
 * A mute toggle. Muting recoils the speaker, folds the waves back into it
 * from the outside in, then cuts a slash through it, leaving a clean gap.
 * Unmuting lifts the slash, the speaker pumps, the waves spring back out from
 * the inside, and a pulse ripples past them.
 */
export function MuteToggle({
  muted: mutedProp,
  defaultMuted = false,
  onMutedChange,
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
}: MuteToggleProps) {
  const text = { ...muteToggleLabels, ...labels };
  const [internal, setInternal] = useState(defaultMuted);
  const muted = mutedProp ?? internal;
  const reducedMotion = useReducedMotionPreference();
  const animate = !reducedMotion && !disableAnimation;
  const press = usePressScale(animate && !disabled, 0.92);

  const { color: foreground } = useResolveClassNames("text-foreground");
  const { color: muteColor } = useResolveClassNames("text-muted");
  const { color: background } = useResolveClassNames("text-background");
  const ink = muted ? muteColor : foreground;

  const inner = useSharedValue(muted ? 0 : 1);
  const outer = useSharedValue(muted ? 0 : 1);
  const slash = useSharedValue(muted ? 1 : 0);
  const recoil = useSharedValue(0);
  const pump = useSharedValue(1);
  const ripple = useSharedValue(0);

  // Plays on every change after the first render, from a press or a parent.
  const [seen, setSeen] = useState(muted);
  const [changes, setChanges] = useState(0);
  if (seen !== muted) {
    setSeen(muted);
    setChanges((value) => value + 1);
  }

  // Plays once per change.
  useEffect(() => {
    if (changes === 0) return;
    if (!animate) {
      inner.value = muted ? 0 : 1;
      outer.value = muted ? 0 : 1;
      slash.value = muted ? 1 : 0;
      return;
    }
    if (muted) {
      outer.value = withTiming(0, FOLD);
      inner.value = withDelay(STAGGER, withTiming(0, FOLD));
      slash.value = withDelay(CUT_DELAY, withTiming(1, CUT));
      recoil.value = withSequence(
        withTiming(-1.5, RECOIL),
        withTiming(0, RECOIL),
      );
    } else {
      slash.value = withTiming(0, FOLD);
      inner.value = withDelay(CUT_DELAY, withSpring(1, motion.press));
      outer.value = withDelay(CUT_DELAY + STAGGER, withSpring(1, motion.press));
      pump.value = withDelay(
        CUT_DELAY,
        withSequence(withTiming(1.14, PUMP), withTiming(1, PUMP)),
      );
      ripple.value = 0;
      ripple.value = withDelay(200, withTiming(1, RIPPLE));
    }
  }, [changes]);

  const speakerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: recoil.value * UNIT }, { scale: pump.value }],
  }));
  const rippleStyle = useAnimatedStyle(() => ({
    opacity: interpolate(ripple.value, [0, 0.3, 1], [0, 0.5, 0]),
    transform: [
      { translateX: 4 * UNIT * ripple.value },
      { scale: 1 + 0.18 * ripple.value },
    ],
  }));

  return (
    <Animated.View style={press.style} className="self-start">
      <Pressable
        {...props}
        ref={ref}
        disabled={disabled}
        hitSlop={HIT_SLOP}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? text.mute}
        accessibilityState={{
          ...accessibilityState,
          selected: muted,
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
          const next = !muted;
          if (mutedProp === undefined) setInternal(next);
          onMutedChange?.(next);
        }}
        className={`size-11 items-center justify-center rounded-full border border-border-strong ${disabled ? "opacity-50" : ""} ${className}`}
      >
        <View style={styles.icon}>
          {/* Recoils when the sound is cut; pumps when it comes back. */}
          <Animated.View style={[styles.layer, styles.speaker, speakerStyle]}>
            <Glyph>
              <Path
                d={SPEAKER}
                stroke={ink}
                strokeWidth={2}
                strokeLinejoin="round"
                fill="none"
              />
            </Glyph>
          </Animated.View>
          <Wave d={INNER} x={15.5} shown={inner} color={ink} />
          <Wave d={OUTER} x={18.5} shown={outer} color={ink} />
          {/* One pulse travels past the outer wave and fades. */}
          <Animated.View
            style={[styles.layer, styles.outerOrigin, rippleStyle]}
          >
            <Glyph>
              <Path
                d={OUTER}
                stroke={ink}
                strokeWidth={2}
                strokeLinecap="round"
                fill="none"
              />
            </Glyph>
          </Animated.View>
          {/* The slash cuts a gap through the speaker as it draws. */}
          <View style={styles.layer}>
            <DrawnPath
              segments={SLASH}
              size={ICON}
              strokeWidth={5.5}
              color={background}
              progress={slash}
            />
          </View>
          <View style={styles.layer}>
            <DrawnPath
              segments={SLASH}
              size={ICON}
              strokeWidth={2}
              color={ink}
              progress={slash}
            />
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

/** A wave that shrinks toward the speaker, so it reads as going back into it. */
function Wave({
  d,
  x,
  shown,
  color,
}: {
  d: string;
  x: number;
  shown: SharedValue<number>;
  color: ColorValue | undefined;
}) {
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, shown.value)),
    transform: [{ scale: 0.3 + 0.7 * shown.value }],
  }));
  return (
    <Animated.View
      style={[
        styles.layer,
        { transformOrigin: [x * UNIT, ICON / 2, 0] },
        style,
      ]}
    >
      <Glyph>
        <Path
          d={d}
          stroke={color}
          strokeWidth={2}
          strokeLinecap="round"
          fill="none"
        />
      </Glyph>
    </Animated.View>
  );
}

function Glyph({ children }: { children: ReactNode }) {
  return (
    <Svg width={ICON} height={ICON} viewBox="0 0 24 24">
      {children}
    </Svg>
  );
}

const styles = StyleSheet.create({
  icon: { width: ICON, height: ICON },
  layer: { position: "absolute", top: 0, left: 0, width: ICON, height: ICON },
  // The speaker's front edge, at x 11.
  speaker: { transformOrigin: [11 * UNIT, ICON / 2, 0] },
  outerOrigin: { transformOrigin: [18.5 * UNIT, ICON / 2, 0] },
});
