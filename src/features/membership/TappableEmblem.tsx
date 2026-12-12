import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import type { MemberRole, Tier } from "@/api/membership";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useTheme } from "@/theme";
import { Sheen } from "./Sheen";
import { metalOf, TierEmblem } from "./TierEmblem";

/**
 * The emblem, tappable for fun: a tap sweeps one shimmer over it in the level's own accent (replays on every tap, but a tap
 * while one is running is ignored, so sweeps never stack). The top level (Black+ for customers, Distinguished for handymen)
 * gets the full sweep, every other level a shorter, fainter one, so it always answers. Not drawn with reduced motion. Purely
 * decorative (the emblem itself is never clipped, only the shimmer is): hidden from screen readers and not a tab stop, with a hit area of at least 44px; the level and its name are
 * already read out beside it. On a card the tap stays on the emblem (the rest of the card still opens the page).
 */
export function TappableEmblem({ tier, role, size, locked = false }: { tier: Tier; role: MemberRole; size: number; locked?: boolean }) {
  const { color } = useTheme();
  const reduced = useReducedMotion();
  const [tick, setTick] = useState(0);
  const running = useRef(false);
  const box = Math.max(size, 44);
  // Reduced motion switched on mid-sweep: the sweep is gone, so a later tap must not stay blocked.
  useEffect(() => {
    if (reduced) running.current = false;
  }, [reduced]);
  const onPress = () => {
    if (reduced || running.current) return;
    running.current = true;
    setTick((n) => n + 1);
  };
  return (
    <Pressable
      testID="emblem-tap"
      accessible={false}
      importantForAccessibility="no"
      focusable={false}
      onPress={onPress}
      style={{ width: box, height: box, alignItems: "center", justifyContent: "center" }}
    >
      <View>
        <TierEmblem tier={tier} size={size} role={role} locked={locked} />
        {reduced ? null : (
          <Sheen
            color={metalOf(color, tier, role)}
            trigger={tick}
            soft={tier !== "BLACK_PLUS"}
            onDone={() => {
              running.current = false;
            }}
          />
        )}
      </View>
    </Pressable>
  );
}
