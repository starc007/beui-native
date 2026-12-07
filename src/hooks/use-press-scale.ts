import {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { motion } from "../styles/motion";

/**
 * Press feedback for small controls: the control sinks to `pressed` while
 * held and springs back on release. Pass `enabled` false for reduced motion.
 */
export function usePressScale(enabled: boolean, pressed = 0.94) {
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  return {
    style,
    onPressIn: () => {
      if (enabled) scale.value = withSpring(pressed, motion.press);
    },
    onPressOut: () => {
      scale.value = withSpring(1, motion.press);
    },
  };
}
