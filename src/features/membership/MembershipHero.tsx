import { View } from "react-native";
import type { MembershipSide } from "@/api/membership";
import { AppText, Icon } from "@/components";
import { formatDate } from "@/features/jobs/jobFormat";
import { useT } from "@/i18n";
import { radius, size, space, useTheme } from "@/theme";
import { MemberCard, showsMemberCard } from "./MemberCard";
import { levelText, progressPercent, progressText, roleLabel, thresholdOf, tierName, totalJobs, windowPhrase } from "./membershipText";
import { Pips } from "./Pips";
import { ProgressRing } from "./ProgressRing";
import { frameOf, TierBackdrop } from "./TierBackdrop";
import { heroOf, metalOf, TierEmblem } from "./TierEmblem";
import { TappableEmblem } from "./TappableEmblem";
import { useEased } from "./useEased";

const PEEK = size.row;

/**
 * The top of the Membership page for one role: the tier's own card (backdrop, edge and pattern that grow richer from Bronze to
 * Black+), a big emblem in a progress ring, the tier name, "Level 3 of 5", the next level in steps (a pip per job it needs)
 * and the plain line "2 more completed jobs to Gold". Behind the card a locked peek of the next level shows its name and need.
 * The ring and pips fill once on open (not with reduced motion). Facts only: no countdowns, scarcity or points; the drop
 * warning stays calm. At the top: "Top level", and the drop date only when the server sent one.
 */
export function MembershipHero({ side }: { side: MembershipSide }) {
  const { t, tn } = useT();
  const { color } = useTheme();
  const accent = metalOf(color, side.tier, side.role);
  const pct = progressPercent(side);
  const e = useEased(1);
  const total = totalJobs(side);
  const text = progressText(side);
  const next = side.next;
  const need = next ? thresholdOf(side, next.tier) : undefined;
  return (
    <View style={{ paddingBottom: next ? PEEK - space[4] : 0 }}>
      {next ? (
        <View
          testID="next-peek"
          accessible
          accessibilityLabel={need === undefined ? t("membership.peekA11yNoNeed", { tier: tierName(next.tier, side.role) }) : t("membership.peekA11y", { tier: tierName(next.tier, side.role), need: tn("membership.ladderJobs", need) })}
          style={{ position: "absolute", left: space[4], right: space[4], bottom: 0, height: PEEK, borderRadius: radius.lg, overflow: "hidden", ...frameOf(color, next.tier, true, side.role) }}
        >
          <TierBackdrop tier={next.tier} locked sheen={false} role={side.role} />
          <View style={{ flex: 1, flexDirection: "row", alignItems: "flex-end", gap: space[3], paddingHorizontal: space[4], paddingBottom: space[2] }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space[2], flex: 1 }}>
              <Icon name="lock" size={size.iconSm} color={color.heroTextMuted} />
              <TierEmblem tier={next.tier} size={space[6]} locked role={side.role} />
              <AppText variant="sm" weight={600} tone="heroText">
                {tierName(next.tier, side.role, true)}
              </AppText>
            </View>
            {need !== undefined ? (
              <AppText variant="sm" tone="heroTextMuted">
                {tn("membership.ladderJobs", need)}
              </AppText>
            ) : null}
          </View>
        </View>
      ) : null}
      <View style={{ borderRadius: radius.lg, overflow: "hidden", padding: space[5], gap: space[4], alignItems: "center", ...frameOf(color, side.tier, false, side.role) }}>
        <TierBackdrop tier={side.tier} role={side.role} />
        <AppText variant="sm" weight={600} tone="heroTextMuted" accessibilityRole="header">
          {roleLabel(side.role)}
        </AppText>
        <ProgressRing size={176} stroke={10} fraction={(pct / 100) * e} accent={accent} track={heroOf(color, side.role).track} percent={pct} label={next ? t("membership.progressA11y", { tier: tierName(next.tier, side.role) }) : text} valueText={text}>
          <TappableEmblem tier={side.tier} size={96} role={side.role} />
        </ProgressRing>
        <View style={{ alignItems: "center" }}>
          <AppText variant="3xl" weight={700} tone="heroText">
            {tierName(side.tier, side.role)}
          </AppText>
          <AppText variant="sm" tone="heroTextMuted">
            {levelText(side.tier)}
          </AppText>
        </View>
        {next ? (
          <View style={{ alignItems: "center", gap: space[2] }}>
            <Pips total={total} filled={Math.floor(e * side.jobsCounted)} accent={accent} />
            <AppText variant="lg" weight={600} tone="heroText" style={{ textAlign: "center" }}>
              {tn("membership.moreJobs", next.jobsNeeded, { tier: tierName(next.tier, side.role) })}
            </AppText>
            <AppText variant="sm" tone="heroTextMuted" style={{ textAlign: "center" }}>
              {t("membership.countedOver", { window: windowPhrase(side.windowDays) })}
            </AppText>
          </View>
        ) : (
          <View style={{ alignItems: "center", gap: space[1] }}>
            <AppText variant="lg" weight={700} tone="heroText">
              {t("membership.topLevel")}
            </AppText>
            <AppText variant="sm" tone="heroTextMuted" style={{ textAlign: "center" }}>
              {text}
            </AppText>
          </View>
        )}
        <MemberCard side={side} />
        {showsMemberCard(side) ? null : (
          <AppText variant="sm" tone="heroTextMuted" style={{ textAlign: "center" }}>
            {t("membership.since", { date: formatDate(side.since) })}
          </AppText>
        )}
        {side.dropsTo && side.dropsOn ? (
          <AppText variant="sm" weight={600} tone="heroText" style={{ textAlign: "center" }}>
            {t("membership.drops", { tier: tierName(side.tier, side.role), date: formatDate(side.dropsOn), dropsTo: tierName(side.dropsTo, side.role) })}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}
