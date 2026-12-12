import { View } from "react-native";
import type { MemberRole, MembershipSide } from "@/api/membership";
import { AppText, Icon, Section } from "@/components";
import { hiddenFromReaders } from "@/components/hiddenFromReaders";
import { useT } from "@/i18n";
import { radius, size, space, useTheme } from "@/theme";
import { milestonesOf } from "./membershipText";
import { heroOf, TierEmblem } from "./TierEmblem";

/**
 * A collection of milestones from facts we really have (a first completed job, each level, the top level). Earned ones are
 * lit and say "Earned"; the others are dim, say "Not earned yet" and how to earn them. No points, streaks or timers.
 */
export function Milestones({ side }: { side: MembershipSide }) {
  const { t } = useT();
  const { color } = useTheme();
  const hero = heroOf(color, side.role);
  return (
    <Section title={t("membership.milestones")}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space[3] }}>
        {milestonesOf(side).map((m) => (
          <View
            key={m.id}
            accessible
            accessibilityLabel={m.earned ? t("membership.msA11yEarned", { name: m.title }) : t("membership.msA11yLocked", { name: m.title, how: m.how ?? "" })}
            style={{ flexGrow: 1, flexBasis: "45%", gap: space[2], padding: space[4], borderRadius: radius.lg, backgroundColor: m.earned ? hero.raised : hero.bg, minHeight: size.row }}
          >
            <View {...hiddenFromReaders} style={{ flexDirection: "row", alignItems: "center", gap: space[2] }}>
              {m.tier ? <TierEmblem tier={m.tier} size={size.chip} locked={!m.earned} role={side.role} /> : <MedalIcon earned={m.earned} role={side.role} />}
            </View>
            <AppText weight={600} tone="heroText">
              {m.title}
            </AppText>
            <AppText variant="sm" weight={m.earned ? 600 : 400} tone="heroTextMuted">
              {m.earned ? t("membership.ms.earned") : t("membership.ms.notYet")}
            </AppText>
            {m.how ? (
              <AppText variant="sm" tone="heroTextMuted">
                {m.how}
              </AppText>
            ) : null}
          </View>
        ))}
      </View>
    </Section>
  );
}

/** The "first job" milestone has no tier, so it gets a plain disc with a tick. */
function MedalIcon({ earned, role }: { earned: boolean; role: MemberRole }) {
  const { color } = useTheme();
  const hero = heroOf(color, role);
  return (
    <View style={{ width: size.chip, height: size.chip, borderRadius: radius.full, alignItems: "center", justifyContent: "center", backgroundColor: earned ? (role === "HANDYMAN" ? color.tierHDistinguished : color.tierGold) : hero.track }}>
      <Icon name="check" size={size.iconMd} color={hero.bg} />
    </View>
  );
}
