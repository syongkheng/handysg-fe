import { View } from "react-native";
import { hiddenFromReaders } from "@/components/hiddenFromReaders";
import { radius, space, useTheme } from "@/theme";

/** Most pips drawn; a need above this shows no pips (the words say it). */
export const MAX_PIPS = 24;

/**
 * Progress in steps: one pip for each completed job the next level needs, a filled disc for each one done and a hollow ring
 * for each still to go (so it never rests on colour). Decorative: the ring and the line under it say the numbers.
 */
export function Pips({ total, filled, accent }: { total: number; filled: number; accent: string }) {
  const { color } = useTheme();
  if (total <= 0 || total > MAX_PIPS) return null;
  return (
    <View testID="pips" {...hiddenFromReaders} style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space[2] }}>
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          testID={i < filled ? "pip-done" : "pip-todo"}
          style={{ width: space[3], height: space[3], borderRadius: radius.full, borderWidth: 2, borderColor: i < filled ? accent : color.heroTextMuted, backgroundColor: i < filled ? accent : "transparent" }}
        />
      ))}
    </View>
  );
}
