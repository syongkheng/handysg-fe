import { useRouter } from "expo-router";
import { Pressable, View } from "react-native";
import type { MemberRole } from "@/api/membership";
import { AppText, Icon } from "@/components";
import { usePressScale } from "@/components/pressFeedback";
import { useT } from "@/i18n";
import { radius, size, space, useTheme } from "@/theme";
import { levelText, progressPercent, progressText, roleLabel, tierLevel, TIER_COUNT, tierName } from "./membershipText";
import { ProgressRing } from "./ProgressRing";
import { frameOf, TierBackdrop } from "./TierBackdrop";
import { heroOf, metalOf } from "./TierEmblem";
import { TappableEmblem } from "./TappableEmblem";
import { useMembership } from "./useMembership";

/**
 * Profile's card for the customer level and Wallet's for the handyman level: a compact version of the Membership hero (the
 * emblem in its progress ring, the tier and its level). A tap opens Membership. Shows nothing at all while membership is
 * off (a 404, an error or an older server), while loading, or when this person has no such side. The level is private to
 * its owner: never put this on a job card, offer or favourite.
 */
export function MembershipCard({ role }: { role: MemberRole }) {
  const { t } = useT();
  const { color } = useTheme();
  const router = useRouter();
  const pressScale = usePressScale();
  const state = useMembership({ quiet: true });
  const side = state.status === "done" ? (role === "CUSTOMER" ? state.membership?.customer : state.membership?.handyman) : undefined;
  if (!side) return null;
  const accent = metalOf(color, side.tier, role);
  const pct = progressPercent(side);
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={t("membership.cardA11y", { role: roleLabel(role), tier: tierName(side.tier, role), level: tierLevel(side.tier), total: TIER_COUNT })}
      onPress={() => router.push({ pathname: "/membership", params: { role: role.toLowerCase() } })}
      style={({ pressed }) => [{ minHeight: size.row, borderRadius: radius.lg, overflow: "hidden", padding: space[4], flexDirection: "row", alignItems: "center", gap: space[4], ...frameOf(color, side.tier, false, role) }, pressScale(pressed)]}
    >
      <TierBackdrop tier={side.tier} role={role} glowX="18%" glowY="50%" glow={0.12} />
      <ProgressRing size={72} stroke={6} fraction={pct / 100} accent={accent} track={heroOf(color, role).track} percent={pct} label={t("membership.progressA11y", { tier: side.next ? tierName(side.next.tier, role) : tierName(side.tier, role) })} valueText={progressText(side)}>
        <TappableEmblem tier={side.tier} size={40} role={role} />
      </ProgressRing>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: space[2] }}>
          <AppText variant="sm" weight={600} tone="heroText">
            {t("membership.title")}
          </AppText>
          <AppText variant="sm" tone="heroTextMuted">
            {roleLabel(role)}
          </AppText>
        </View>
        <AppText variant="2xl" weight={700} tone="heroText" maxFontSizeMultiplier={1.3} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>
          {tierName(side.tier, role)}
        </AppText>
        <AppText variant="sm" tone="heroTextMuted">
          {levelText(side.tier)}
        </AppText>
      </View>
      <Icon name="chevronRight" size={size.iconSm} color={color.heroTextMuted} />
    </Pressable>
  );
}
