import { View } from "react-native";
import type { Tier } from "@/api/membership";
import { AppText } from "@/components";
import { radius, space, useTheme } from "@/theme";
import { levelText, tierLevel, TIER_COUNT, tierName } from "./membershipText";

/**
 * A tier's badge: its name and "Level 3 of 5", with a row of five dots filled up to the level. The name and the level
 * say it in words and the dots are decoration, so the tier never depends on colour. Neutral colours only.
 */
export function TierBadge({ tier }: { tier: Tier }) {
  const { color } = useTheme();
  const level = tierLevel(tier);
  return (
    <View style={{ gap: space[1] }}>
      <AppText variant="xl" weight={700}>
        {tierName(tier)}
      </AppText>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space[2] }}>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: "row", gap: space[1] }}>
          {Array.from({ length: TIER_COUNT }, (_, i) => (
            <View
              key={i}
              style={{
                width: space[2],
                height: space[2],
                borderRadius: radius.full,
                borderWidth: 1,
                borderColor: i < level ? color.text : color.borderStrong,
                backgroundColor: i < level ? color.text : "transparent",
              }}
            />
          ))}
        </View>
        <AppText variant="sm" tone="textMuted">
          {levelText(tier)}
        </AppText>
      </View>
    </View>
  );
}
