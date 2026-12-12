import { Platform, View } from "react-native";
import type { MembershipSide } from "@/api/membership";
import { AppText } from "@/components";
import { useT } from "@/i18n";
import { radius, space, useTheme } from "@/theme";
import { memberSinceText, spelled } from "./membershipText";
import { metalOf } from "./TierEmblem";

/**
 * The Black+ member card inside the hero: "At Black+ since Dec 2027" (the date this level was reached) and the private member code, in a foil-edged strip (the hero's own backdrop makes the one sheen, so none here). Customers only, Black+ only, only while perks are active and the server sent both; every other level,
 * or an older server, gets nothing here (the hero already says "At this level since"). The code is the person's own: never shown to anyone else.
 */
export function showsMemberCard(side: MembershipSide): boolean {
  return side.role === "CUSTOMER" && side.tier === "BLACK_PLUS" && side.perksActive === true && !!side.memberCode && !!side.memberSince && memberSinceText(side.memberSince) !== undefined;
}

export function MemberCard({ side }: { side: MembershipSide }) {
  const { t } = useT();
  const { color } = useTheme();
  if (!showsMemberCard(side)) return null;
  const date = memberSinceText(side.memberSince!)!;
  const since = t("membership.card.since", { date });
  const foil = metalOf(color, "BLACK_PLUS");
  return (
    <View
      testID="member-card"
      accessible
      accessibilityLabel={t("membership.card.a11y", { since, code: spelled(side.memberCode ?? "") })}
      style={{ alignSelf: "stretch", overflow: "hidden", borderRadius: radius.md, borderWidth: 1, borderColor: foil, backgroundColor: color.tierBlackPlusSurface, padding: space[4], gap: space[2], alignItems: "center" }}
    >
      <AppText variant="sm" weight={600} tone="heroText">
        {since}
      </AppText>
      <AppText variant="xs" tone="heroTextMuted">
        {t("membership.card.code")}
      </AppText>
      <AppText variant="xl" weight={700} tone="heroText" style={{ fontFamily: Platform.select({ ios: "Menlo", default: "monospace" }), letterSpacing: 2 }}>
        {side.memberCode}
      </AppText>
      <AppText variant="xs" tone="heroTextMuted">
        {t("membership.card.private")}
      </AppText>
    </View>
  );
}
