import { useEffect, useState } from "react";
import { Animated, View } from "react-native";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { radius, size, space, useTheme } from "@/theme";
import { hiddenFromReaders } from "./hiddenFromReaders";

const PULSE_MS = 900;

/**
 * Design system "Loading": a placeholder shaped like a job card, in flat `color-surface-muted`
 * blocks that slowly fade in and out (no shimmer, no gradient). It is as tall as a real card, so the
 * page doesn't jump when the jobs arrive. Held still with reduced motion. Hidden from screen readers:
 * the list says it is loading (`SkeletonList`).
 */
export function SkeletonCard() {
  const { color } = useTheme();
  const reduced = useReducedMotion();
  const [pulse] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (reduced) {
      pulse.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.5, duration: PULSE_MS, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: PULSE_MS, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduced, pulse]);

  const block = { backgroundColor: color.surfaceMuted, borderRadius: radius.sm } as const;
  return (
    <Animated.View
      testID="skeleton-card"
      {...hiddenFromReaders}
      style={{ opacity: pulse, gap: space[3], padding: space[4], borderRadius: radius.lg, borderWidth: 1, borderColor: color.border, backgroundColor: color.surface }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: space[3] }}>
        <View style={{ width: size.chip, height: size.chip, ...block, borderRadius: radius.md }} />
        <View style={{ flex: 1, gap: space[2] }}>
          <View style={{ height: space[3], width: "70%", ...block }} />
          <View style={{ height: space[2], width: "45%", ...block }} />
        </View>
      </View>
      <View style={{ height: 1, backgroundColor: color.border }} />
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ height: space[5], width: size.chip * 2, ...block, borderRadius: radius.full }} />
        <View style={{ height: space[1], width: size.chip * 2, ...block }} />
      </View>
    </Animated.View>
  );
}

/** A few placeholder cards that stand for a list that is loading; announced once as "label". */
export function SkeletonList({ label, count = 3 }: { label: string; count?: number }) {
  return (
    <View accessible accessibilityLabel={label} accessibilityRole="progressbar" accessibilityState={{ busy: true }} style={{ gap: space[3] }}>
      {Array.from({ length: count }, (_, i) => (
        <SkeletonCard key={i} />
      ))}
    </View>
  );
}
