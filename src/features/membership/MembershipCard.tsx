import { useRouter } from "expo-router";
import { View } from "react-native";
import type { MemberRole } from "@/api/membership";
import { AppText, Icon, PressableCard } from "@/components";
import { useT } from "@/i18n";
import { size, space, useTheme } from "@/theme";
import { roleLabel, tierLevel, TIER_COUNT, tierName } from "./membershipText";
import { TierBadge } from "./TierBadge";
import { useMembership } from "./useMembership";

/**
 * Profile's card for the customer level and Wallet's for the handyman level: the tier, and a tap opens Membership. Shows
 * nothing at all while membership is off (a 404, an error or an older server), while loading, or when this person has no
 * such side. The level is private to its owner: never put this on a job card, offer or favourite.
 */
export function MembershipCard({ role }: { role: MemberRole }) {
  const { t } = useT();
  const { color } = useTheme();
  const router = useRouter();
  const state = useMembership({ quiet: true });
  const side = state.status === "done" ? (role === "CUSTOMER" ? state.membership?.customer : state.membership?.handyman) : undefined;
  if (!side) return null;
  return (
    <PressableCard
      accessibilityRole="link"
      accessibilityLabel={t("membership.cardA11y", { role: roleLabel(role), tier: tierName(side.tier), level: tierLevel(side.tier), total: TIER_COUNT })}
      onPress={() => router.push({ pathname: "/membership", params: { role: role.toLowerCase() } })}
      style={{ flexDirection: "row", alignItems: "center", gap: space[3] }}
    >
      <View style={{ flex: 1, gap: space[2] }}>
        <View>
          <AppText variant="md" weight={600}>
            {t("membership.title")}
          </AppText>
          <AppText variant="sm" tone="textMuted">
            {roleLabel(role)}
          </AppText>
        </View>
        <TierBadge tier={side.tier} />
      </View>
      <Icon name="chevronRight" size={size.iconSm} color={color.textMuted} />
    </PressableCard>
  );
}
