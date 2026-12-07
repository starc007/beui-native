import { useEffect } from "react";
import { type ColorValue, StyleSheet, View } from "react-native";
import Animated, {
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { EASE_OUT } from "../styles/motion";

const SPARK_MS = 420;
const RING_MS = 400;

export type SparkBurstProps = {
  /** Each new id plays one burst. 0 plays nothing. */
  id: number;
  color: ColorValue | undefined;
  /** Sparks around the ring. Defaults to 8. */
  count?: number;
  /** How far the far sparks travel from the centre, in points. Near ones go 70% as far. */
  distance: number;
  /** Adds a ring that expands and fades behind the sparks. */
  ring?: boolean;
  /** Ring size at the start, in points. Defaults to `distance`. */
  ringSize?: number;
  /** Waits this long before the burst, in milliseconds. */
  delay?: number;
};

/**
 * A ring of sparks thrown out from the centre of its parent, alternating near
 * and far so it reads with depth. Lay it over the icon it celebrates.
 */
export function SparkBurst({ id, ...props }: SparkBurstProps) {
  if (id === 0) return null;
  return <Burst key={id} {...props} />;
}

function Burst({
  color,
  count = 8,
  distance,
  ring = false,
  ringSize = distance,
  delay = 0,
}: Omit<SparkBurstProps, "id">) {
  const progress = useSharedValue(0);
  const ringProgress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(
      delay,
      withTiming(1, { duration: SPARK_MS, easing: EASE_OUT }),
    );
    ringProgress.value = withDelay(
      delay,
      withTiming(1, { duration: RING_MS, easing: EASE_OUT }),
    );
  }, [delay, progress, ringProgress]);

  const ringStyle = useAnimatedStyle(() => ({
    opacity: ringProgress.value === 0 ? 0 : 1 - ringProgress.value,
    transform: [{ scale: 0.3 + 1.6 * ringProgress.value }],
  }));

  return (
    <View pointerEvents="none" style={styles.layer}>
      {ring ? (
        <Animated.View
          style={[
            styles.ring,
            {
              width: ringSize,
              height: ringSize,
              borderRadius: ringSize / 2,
              borderColor: color,
            },
            ringStyle,
          ]}
        />
      ) : null}
      {Array.from({ length: count }, (_, index) => {
        const angle = (index / count) * Math.PI * 2 - Math.PI / 2;
        const far = index % 2 === 0;
        const reach = far ? distance : distance * 0.7;
        return (
          <Spark
            key={index}
            progress={progress}
            x={Math.cos(angle) * reach}
            y={Math.sin(angle) * reach}
            size={far ? 4 : 3}
            // Near sparks leave a beat later, so the ring blooms outward.
            lag={far ? 0 : 0.08}
            color={color}
          />
        );
      })}
    </View>
  );
}

function Spark({
  progress,
  x,
  y,
  size,
  lag,
  color,
}: {
  progress: SharedValue<number>;
  x: number;
  y: number;
  size: number;
  lag: number;
  color: ColorValue | undefined;
}) {
  const style = useAnimatedStyle(() => {
    const p = interpolate(progress.value, [lag, 1], [0, 1], "clamp");
    return {
      opacity: interpolate(p, [0, 0.25, 1], [0, 1, 0]),
      transform: [{ translateX: x * p }, { translateY: y * p }],
    };
  });
  return (
    <Animated.View
      style={[
        styles.spark,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          marginLeft: -size / 2,
          marginTop: -size / 2,
          backgroundColor: color,
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  layer: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    overflow: "visible",
  },
  ring: { position: "absolute", borderWidth: 2 },
  spark: { position: "absolute", left: "50%", top: "50%" },
});
