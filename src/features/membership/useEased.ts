import { useEffect, useState } from "react";
import { Animated, Easing } from "react-native";
import { useReducedMotion } from "@/hooks/useReducedMotion";

/**
 * A number that eases from 0 up to `target` once when it appears (and again if the target changes), for the progress
 * count and the ring fill. With reduced motion on it is simply the target, at once.
 */
export function useEased(target: number, enabled = true, duration = 900): number {
  const reduced = useReducedMotion();
  const still = reduced || !enabled;
  const [shown, setShown] = useState(still ? target : 0);
  useEffect(() => {
    if (still) return;
    const v = new Animated.Value(0);
    const id = v.addListener(({ value }) => setShown(value));
    const run = Animated.timing(v, { toValue: target, duration, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    run.start();
    return () => {
      run.stop();
      v.removeListener(id);
    };
  }, [still, target, duration]);
  return still ? target : shown;
}
