import { View } from "react-native";
import type { MembershipSide } from "@/api/membership";
import { AppText } from "@/components";
import { formatDate } from "@/features/jobs/jobFormat";
import { useT } from "@/i18n";
import { radius, space, useTheme } from "@/theme";
import { HeroBackdrop } from "./HeroBackdrop";
import { levelText, progressPercent, progressText, roleLabel, tierName, totalJobs } from "./membershipText";
import { ProgressRing } from "./ProgressRing";
import { metalOf, TierEmblem } from "./TierEmblem";
import { useEased } from "./useEased";

/**
 * The top of the Membership page for one role: a dark hero with a glow in the tier's metal, a big emblem inside a
 * progress ring, the tier's name, "Level 3 of 5" and "3 / 5 jobs to Gold". The ring fills and the count rises once when it
 * opens (not with reduced motion). The sentence for readers sits on the ring; the drop warning stays calm and factual.
 */
export function MembershipHero({ side }: { side: MembershipSide }) {
  const { t, tn } = useT();
  const { color } = useTheme();
  const accent = metalOf(color, side.tier);
  const pct = progressPercent(side);
  const e = useEased(1);
  const total = totalJobs(side);
  const text = progressText(side);
  return (
    <View style={{ borderRadius: radius.lg, overflow: "hidden", padding: space[5], gap: space[4], alignItems: "center" }}>
      <HeroBackdrop accent={accent} />
      <AppText variant="sm" weight={600} tone="heroTextMuted" accessibilityRole="header">
        {roleLabel(side.role)}
      </AppText>
      <ProgressRing size={176} stroke={10} fraction={(pct / 100) * e} accent={accent} percent={pct} label={side.next ? t("membership.progressA11y", { tier: tierName(side.next.tier) }) : text} valueText={text}>
        <TierEmblem tier={side.tier} size={96} />
      </ProgressRing>
      <View style={{ alignItems: "center" }}>
        <AppText variant="3xl" weight={700} tone="heroText">
          {tierName(side.tier)}
        </AppText>
        <AppText variant="sm" tone="heroTextMuted">
          {levelText(side.tier)}
        </AppText>
      </View>
      {side.next ? (
        <View style={{ alignItems: "center" }}>
          <AppText variant="2xl" weight={700} tone="heroText">
            {Math.round(e * side.jobsCounted)}
          </AppText>
          <AppText variant="sm" tone="heroTextMuted">
            {tn("membership.jobsTo", total, { tier: tierName(side.next.tier) })}
          </AppText>
        </View>
      ) : (
        <>
          <AppText variant="lg" weight={600} tone="heroText">
            {t("membership.topLevel")}
          </AppText>
          <AppText variant="sm" tone="heroTextMuted" style={{ textAlign: "center" }}>
            {text}
          </AppText>
        </>
      )}
      <AppText variant="sm" tone="heroTextMuted" style={{ textAlign: "center" }}>
        {t("membership.since", { date: formatDate(side.since) })}
      </AppText>
      {side.dropsTo && side.dropsOn ? (
        <AppText variant="sm" weight={600} tone="heroText" style={{ textAlign: "center" }}>
          {t("membership.drops", { tier: tierName(side.tier), date: formatDate(side.dropsOn), dropsTo: tierName(side.dropsTo) })}
        </AppText>
      ) : null}
    </View>
  );
}
