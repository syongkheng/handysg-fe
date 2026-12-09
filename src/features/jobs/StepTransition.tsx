import { useEffect, useState, type ReactNode } from "react";
import { Animated } from "react-native";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { space } from "@/theme";

/** How far a step starts from its final place: none with reduced motion (it only fades). */
export function stepOffset(direction: "forward" | "back", reduced: boolean) {
  return reduced ? 0 : direction === "forward" ? space[6] : -space[6];
}

/**
 * Slides and fades a step's content in when it mounts: from the right when moving forward, from the
 * left when going back. Give it a `key` per step so each step remounts. With reduced motion it only
 * fades (no slide).
 */
export function StepTransition({ direction, children }: { direction: "forward" | "back"; children: ReactNode }) {
  const reduced = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(progress, { toValue: 1, duration: 220, useNativeDriver: true }).start();
  }, [progress]);
  const from = stepOffset(direction, reduced);
  return (
    <Animated.View
      style={{
        gap: space[6],
        opacity: progress,
        transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }],
      }}
    >
      {children}
    </Animated.View>
  );
}
