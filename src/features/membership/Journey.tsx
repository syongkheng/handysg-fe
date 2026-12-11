import { View } from "react-native";
import { TIERS, type MembershipSide } from "@/api/membership";
import { AppText, Icon, Section } from "@/components";
import { useT } from "@/i18n";
import { radius, size, space, useTheme } from "@/theme";
import { plannedCommissionOf, thresholdOf, tierLevel, tierName } from "./membershipText";
import { TierEmblem } from "./TierEmblem";

const EMBLEM = 44;

/**
 * The five levels as a vertical path on a dark panel: levels passed carry a tick, yours is lifted and marked "Your level",
 * the rest are dimmed ("Next level", "Not reached yet"). Each says the completed jobs it needs when the server told us.
 * A handyman's planned commission sits under its level, ALWAYS in a "Planned, not active yet" chip: it is never applied.
 */
export function Journey({ side }: { side: MembershipSide }) {
  const { t, tn } = useT();
  const { color } = useTheme();
  const here = tierLevel(side.tier);
  const anyPlanned = TIERS.some((tier) => plannedCommissionOf(side, tier) !== undefined);
  return (
    <Section title={t("membership.journey")}>
      <View style={{ backgroundColor: color.heroBg, borderRadius: radius.lg, padding: space[4] }}>
        {TIERS.map((tier, i) => {
          const level = i + 1;
          const current = level === here;
          const passed = level < here;
          const need = thresholdOf(side, tier);
          const jobs = need === undefined ? undefined : need === 0 ? t("membership.ladderStart") : tn("membership.ladderJobs", need);
          const state = current ? t("membership.ladderYou") : passed ? t("membership.ladderReached") : level === here + 1 ? t("membership.ladderNext") : t("membership.ladderLocked");
          const commission = plannedCommissionOf(side, tier);
          const last = i === TIERS.length - 1;
          return (
            <View key={tier} accessible style={{ flexDirection: "row", gap: space[3], minHeight: size.row }}>
              <View style={{ alignItems: "center", width: EMBLEM }}>
                <View style={{ width: EMBLEM, height: EMBLEM, alignItems: "center", justifyContent: "center", borderRadius: radius.full, backgroundColor: current ? color.heroBgRaised : "transparent" }}>
                  <TierEmblem tier={tier} size={current ? EMBLEM : EMBLEM - 8} locked={level > here} />
                  {passed ? (
                    <View style={{ position: "absolute", right: -2, bottom: -2, width: space[5], height: space[5], borderRadius: radius.full, backgroundColor: color.heroText, alignItems: "center", justifyContent: "center" }}>
                      <Icon name="check" size={size.iconXs} color={color.heroBg} />
                    </View>
                  ) : null}
                </View>
                {!last ? <View style={{ flex: 1, width: 2, marginVertical: space[1], backgroundColor: passed ? color.heroTextMuted : color.heroTrack }} /> : null}
              </View>
              <View style={{ flex: 1, gap: space[1], paddingBottom: last ? 0 : space[4], paddingTop: space[1] }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: space[2], flexWrap: "wrap" }}>
                  <AppText weight={current ? 700 : 600} tone="heroText">
                    {tierName(tier)}
                  </AppText>
                  <AppText variant="sm" weight={current ? 700 : 400} tone="heroTextMuted">
                    {state}
                  </AppText>
                </View>
                {jobs ? (
                  <AppText variant="sm" tone="heroTextMuted">
                    {jobs}
                  </AppText>
                ) : null}
                {commission !== undefined ? (
                  <View style={{ gap: space[1], alignItems: "flex-start" }}>
                    <View style={{ borderWidth: 1, borderColor: color.heroTextMuted, borderRadius: radius.full, paddingVertical: space[1], paddingHorizontal: space[3] }}>
                      <AppText variant="xs" weight={600} tone="heroTextMuted">
                        {t("membership.planned")}
                      </AppText>
                    </View>
                    <AppText variant="sm" tone="heroTextMuted">
                      {t("membership.ladderCommission", { percent: String(commission) })}
                    </AppText>
                  </View>
                ) : null}
              </View>
            </View>
          );
        })}
      </View>
      {anyPlanned ? (
        <AppText variant="sm" tone="textMuted">
          {t("membership.ladderPlannedNote")}
        </AppText>
      ) : null}
    </Section>
  );
}
