import { View } from "react-native";
import { TIERS, type MembershipSide } from "@/api/membership";
import { AppText, Card, Section } from "@/components";
import { formatDate } from "@/features/jobs/jobFormat";
import { useT } from "@/i18n";
import { radius, size, space, useTheme } from "@/theme";
import { plannedCommissionOf, progressPercent, progressText, roleLabel, thresholdOf, tierLevel, tierName } from "./membershipText";
import { TierBadge } from "./TierBadge";

/** The progress bar: a 4px-style track with a fill, and the words alongside, so a reader gets "3 of 5 completed jobs to Gold". No animation. */
function Progress({ side }: { side: MembershipSide }) {
  const { color } = useTheme();
  const { t } = useT();
  const pct = progressPercent(side);
  const text = progressText(side);
  return (
    <View style={{ gap: space[2] }}>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={side.next ? t("membership.progressA11y", { tier: tierName(side.next.tier) }) : text}
        accessibilityValue={{ min: 0, max: 100, now: pct, text }}
        style={{ height: space[2], borderRadius: radius.full, backgroundColor: color.border, overflow: "hidden" }}
      >
        <View style={{ width: `${pct}%`, height: space[2], backgroundColor: color.primary }} />
      </View>
      <AppText variant="sm" tone="textMuted">
        {text}
      </AppText>
    </View>
  );
}

/** Every tier, with what it needs when known and where you are (in words: "Your level", "Reached", "Next level"). */
function Ladder({ side }: { side: MembershipSide }) {
  const { t, tn } = useT();
  const { color } = useTheme();
  const here = tierLevel(side.tier);
  return (
    <Section title={t("membership.ladder")}>
      <View style={{ borderWidth: 1, borderColor: color.border, borderRadius: radius.lg, backgroundColor: color.surface, overflow: "hidden" }}>
        {TIERS.map((tier, i) => {
          const level = i + 1;
          const need = thresholdOf(side, tier);
          const state = level === here ? t("membership.ladderYou") : level < here ? t("membership.ladderReached") : level === here + 1 ? t("membership.ladderNext") : undefined;
          const jobs = need === undefined ? undefined : need === 0 ? t("membership.ladderStart") : tn("membership.ladderJobs", need);
          const current = level === here;
          const commission = plannedCommissionOf(side, tier);
          return (
            <View
              key={tier}
              accessible
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: space[3],
                minHeight: size.row,
                paddingVertical: space[3],
                paddingHorizontal: space[4],
                borderTopWidth: i === 0 ? 0 : 1,
                borderTopColor: color.border,
                backgroundColor: current ? color.surfaceMuted : color.surface,
              }}
            >
              <View style={{ flex: 1 }}>
                <AppText weight={current ? 700 : 600}>{tierName(tier)}</AppText>
                {jobs ? (
                  <AppText variant="sm" tone="textMuted">
                    {jobs}
                  </AppText>
                ) : null}
                {commission !== undefined ? (
                  <AppText variant="sm" tone="textMuted">
                    {t("membership.ladderCommission", { percent: String(commission) })}
                  </AppText>
                ) : null}
              </View>
              {state ? (
                <AppText variant="sm" weight={current ? 700 : 400} tone={current ? "text" : "textMuted"}>
                  {state}
                </AppText>
              ) : null}
            </View>
          );
        })}
      </View>
      {TIERS.some((tier) => plannedCommissionOf(side, tier) !== undefined) ? (
        <AppText variant="sm" tone="textMuted">
          {t("membership.ladderPlannedNote")}
        </AppText>
      ) : null}
    </Section>
  );
}

/** Benefits: all planned, none active. Never says save, free or applied; never shows a commission as taken. */
function Benefits({ side }: { side: MembershipSide }) {
  const { t } = useT();
  const percent = side.plannedBenefits.commissionPercent;
  return (
    <Section title={t("membership.benefits")}>
      <Card>
        {side.role === "CUSTOMER" ? (
          <Benefit title={t("membership.benefit.customer")} body={t("membership.benefit.customerBody")} />
        ) : typeof percent === "number" ? (
          <Benefit title={t("membership.benefit.commission")} body={t("membership.benefit.commissionBody", { percent: String(percent) })} />
        ) : null}
        <AppText variant="sm" weight={600}>
          {t("membership.noPayment")}
        </AppText>
      </Card>
    </Section>
  );
}

function Benefit({ title, body }: { title: string; body: string }) {
  const { t } = useT();
  const { color } = useTheme();
  return (
    <View accessible style={{ gap: space[1] }}>
      <AppText weight={600}>{title}</AppText>
      <View style={{ alignSelf: "flex-start", borderWidth: 1, borderColor: color.borderStrong, borderRadius: radius.full, paddingVertical: space[1], paddingHorizontal: space[3] }}>
        <AppText variant="xs" weight={600} tone="textMuted">
          {t("membership.planned")}
        </AppText>
      </View>
      <AppText variant="sm" tone="textMuted">
        {body}
      </AppText>
    </View>
  );
}

/** One side's membership page content: tier, progress, when it would drop, the ladder and the benefits. */
export function RoleSection({ side }: { side: MembershipSide }) {
  const { t } = useT();
  return (
    <View style={{ gap: space[6] }}>
      <Section title={roleLabel(side.role)}>
        <Card>
          <TierBadge tier={side.tier} />
          <Progress side={side} />
          <AppText variant="sm" tone="textMuted">
            {t("membership.since", { date: formatDate(side.since) })}
          </AppText>
          {side.dropsTo && side.dropsOn ? (
            <AppText variant="sm" weight={600}>
              {t("membership.drops", { tier: tierName(side.tier), date: formatDate(side.dropsOn), dropsTo: tierName(side.dropsTo) })}
            </AppText>
          ) : null}
        </Card>
      </Section>
      <Ladder side={side} />
      <Benefits side={side} />
    </View>
  );
}

