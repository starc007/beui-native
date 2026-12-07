import { useEffect, useState } from "react";
import { Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  ReduceMotion,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { FullWindowOverlay } from "react-native-screens";
import { scheduleOnRN } from "react-native-worklets";
import { useResolveClassNames } from "uniwind";
import { useReducedMotionPreference } from "../../hooks/use-reduced-motion";

export type ConfettiOptions = {
  /** Where the burst starts, in window points. Defaults to the centre of the window. */
  origin?: { x: number; y: number };
  /** How many pieces to throw. Defaults to 80. */
  count?: number;
  /** Piece colours. Defaults to the theme's primary colour plus 5 warm and cool accents. */
  colors?: string[];
  /** Direction of the throw in degrees: 90 is straight up, 0 is right. Defaults to 90. */
  angle?: number;
  /** How wide the throw fans out around `angle`, in degrees. Defaults to 70. */
  spread?: number;
  /** Launch speed multiplier: 0.5 is a small pop, 1.5 a big one. Defaults to 1. */
  power?: number;
};

export type ConfettiHostProps = {
  /** Draws nothing, independently of the system preference. */
  disableAnimation?: boolean;
};

const ACCENTS = ["#f97316", "#facc15", "#22c55e", "#38bdf8", "#f43f5e"];
// Paper physics per 60 fps frame. Strong air drag turns the launch into a
// quick pop that slows at once; with gravity it caps the fall at a gentle
// terminal speed (GRAVITY × DRAG / (1 − DRAG), about 3.4 points a frame).
const FRAME_MS = 1000 / 60;
const GRAVITY = 0.22;
const DRAG = 0.94;
const SPEED_MIN = 11;
const SPEED_RANGE = 9;
// Pieces leave over this many ms, so the burst blooms instead of starting as one dot.
const STAGGER_MS = 70;
const FADE_MS = 600;
const LIFE_MIN = 2400;
const LIFE_RANGE = 1000;

type Piece = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  spin: number;
  flip: number;
  flipSpeed: number;
  sway: number;
  swaySpeed: number;
  swayWidth: number;
  width: number;
  height: number;
  round: boolean;
  color: string;
  born: number;
  life: number;
};

type Burst = { id: number; pieces: Piece[]; duration: number };

const hosts = new Set<(options: ConfettiOptions) => void>();

/**
 * Throws a burst of confetti from any handler, like a toast. Needs one
 * `ConfettiHost` mounted near the root of the app. Draws nothing with
 * reduced motion.
 */
export function confetti(options: ConfettiOptions = {}) {
  for (const host of hosts) host(options);
}

function makePieces(
  options: ConfettiOptions,
  fallback: { x: number; y: number },
  theme: string[],
): Piece[] {
  const {
    origin = fallback,
    count = 80,
    colors = theme,
    angle = 90,
    spread = 70,
    power = 1,
  } = options;
  return Array.from({ length: count }, (_, index) => {
    const direction =
      ((angle + (Math.random() - 0.5) * spread) * Math.PI) / 180;
    const speed = (SPEED_MIN + Math.random() * SPEED_RANGE) * power;
    const width = 5 + Math.random() * 5;
    return {
      // A few points of scatter, so pieces do not all leave from one spot.
      x: origin.x + (Math.random() - 0.5) * 8,
      y: origin.y + (Math.random() - 0.5) * 8,
      vx: Math.cos(direction) * speed,
      vy: -Math.sin(direction) * speed,
      rotation: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.24,
      flip: Math.random() * Math.PI,
      flipSpeed: 0.06 + Math.random() * 0.1,
      sway: Math.random() * Math.PI * 2,
      swaySpeed: 0.05 + Math.random() * 0.06,
      swayWidth: 0.4 + Math.random() * 0.7,
      width,
      height: width * (1.4 + Math.random() * 0.6),
      round: Math.random() < 0.25,
      color: colors[index % colors.length] ?? "#f97316",
      born: Math.random() * STAGGER_MS,
      life: LIFE_MIN + Math.random() * LIFE_RANGE,
    };
  });
}

/**
 * The layer confetti draws on. Mount one near the root of the app; it renders
 * nothing until `confetti()` is called and is removed once the last piece has
 * fallen. It never takes touches. On iOS it draws above sheets and native tab
 * bars.
 */
export function ConfettiHost({ disableAnimation = false }: ConfettiHostProps) {
  const [bursts, setBursts] = useState<Burst[]>([]);
  const reducedMotion = useReducedMotionPreference();
  const off = reducedMotion || disableAnimation;
  const { width, height } = useWindowDimensions();
  const { color: primary } = useResolveClassNames("text-primary");

  useEffect(() => {
    if (off) return;
    let next = 0;
    const theme = typeof primary === "string" ? [primary, ...ACCENTS] : ACCENTS;
    const host = (options: ConfettiOptions) => {
      const pieces = makePieces(
        options,
        { x: width / 2, y: height / 2 },
        theme,
      );
      const duration = Math.max(
        ...pieces.map((piece) => piece.born + piece.life),
      );
      next += 1;
      const id = next;
      setBursts((list) => [...list, { id, pieces, duration }]);
    };
    hosts.add(host);
    return () => {
      hosts.delete(host);
    };
  }, [height, off, primary, width]);

  const remove = (id: number) =>
    setBursts((list) => list.filter((burst) => burst.id !== id));

  if (off || bursts.length === 0) return null;

  const layer = (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {bursts.map((burst) => (
        <BurstLayer key={burst.id} burst={burst} onDone={remove} />
      ))}
    </View>
  );

  return Platform.OS === "ios" ? (
    <FullWindowOverlay unstable_accessibilityContainerViewIsModal={false}>
      {layer}
    </FullWindowOverlay>
  ) : (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.android}
    >
      {layer}
    </View>
  );
}

function BurstLayer({
  burst,
  onDone,
}: {
  burst: Burst;
  onDone: (id: number) => void;
}) {
  const clock = useSharedValue(0);

  // Runs once per burst.
  useEffect(() => {
    clock.value = withTiming(
      burst.duration,
      {
        duration: burst.duration,
        easing: Easing.linear,
        reduceMotion: ReduceMotion.Never,
      },
      (finished) => {
        if (finished) scheduleOnRN(onDone, burst.id);
      },
    );
  }, []);

  return burst.pieces.map((piece, index) => (
    <PieceView key={index} piece={piece} clock={clock} />
  ));
}

function PieceView({
  piece,
  clock,
}: {
  piece: Piece;
  clock: SharedValue<number>;
}) {
  const style = useAnimatedStyle(() => {
    const age = clock.value - piece.born;
    if (age < 0) return { opacity: 0 };
    // Frames since launch, solved in closed form so any frame rate plays the same.
    const n = age / FRAME_MS;
    const decay = DRAG ** n;
    const travel = (DRAG * (1 - decay)) / (1 - DRAG);
    // Paper sways side to side as it falls.
    const sway =
      (piece.swayWidth / piece.swaySpeed) *
      (Math.cos(piece.sway) - Math.cos(piece.sway + piece.swaySpeed * n));
    const x = piece.x + piece.vx * travel + sway;
    const y =
      piece.y +
      piece.vy * travel +
      ((GRAVITY * DRAG) / (1 - DRAG)) * (n - travel);
    const fade = Math.min(1, (piece.life - age) / FADE_MS);
    return {
      opacity: Math.max(0, fade),
      transform: [
        { translateX: x - piece.width / 2 },
        { translateY: y - piece.height / 2 },
        { rotate: `${piece.rotation + piece.spin * n}rad` },
        // Turning about one axis: the piece narrows to an edge and back,
        // which reads as paper tumbling.
        { scaleY: Math.cos(piece.flip + piece.flipSpeed * n) },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        styles.piece,
        {
          width: piece.width,
          height: piece.round ? piece.width : piece.height,
          borderRadius: piece.round ? piece.width / 2 : 1,
          backgroundColor: piece.color,
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  android: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 1000,
    elevation: 1000,
  },
  piece: { position: "absolute", left: 0, top: 0 },
});
