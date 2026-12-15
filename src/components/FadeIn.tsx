import { useEffect, useState, type ReactNode } from "react";
import { Animated, type StyleProp, type ViewStyle } from "react-native";
import { useReducedMotion } from "@/hooks/useReducedMotion";

/** How long content takes to appear once it replaces a skeleton (design system "Motion"). */
export const FADE_IN_MS = 180;

/**
 * Fades its children in when it mounts, so content arriving in place of a skeleton settles instead
 * of popping. Opacity only (nothing moves, so no layout jump); shown at once with reduced motion.
 * Mount it when the data arrives, not around the skeleton itself.
 */
export function FadeIn({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const [opacity] = useState(() => new Animated.Value(reduced ? 1 : 0));
  useEffect(() => {
    if (reduced) {
      opacity.setValue(1);
      return;
    }
    const run = Animated.timing(opacity, { toValue: 1, duration: FADE_IN_MS, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [reduced, opacity]);
  return <Animated.View style={[style, { opacity }]}>{children}</Animated.View>;
}
