import { View } from "react-native";
import type { MembershipSide } from "@/api/membership";
import { AppText, Section } from "@/components";
import { TRADES } from "@/features/home/trades";
import { tradeName } from "@/features/jobs/jobFormat";
import { useT } from "@/i18n";
import { radius, space, useTheme } from "@/theme";
import { windowPhrase } from "./membershipText";
import { frameOf, TierBackdrop } from "./TierBackdrop";
import { useRecap } from "./useRecap";

const num = (n: unknown): number => (typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);

/**
 * A customer's private year recap: counts only (jobs completed, trades, handymen worked with, jobs that named a saved handyman), shown
 * only when the server says `eligible` (Black+ with perks active) and there is something to say. Any stat that is 0 is left
 * out; nothing about amounts, names or other people. Asked only at the top level; nothing at all when the server is older or
 * the request fails.
 */
export function YearRecap({ side }: { side: MembershipSide }) {
  const { t, tn } = useT();
  const { color } = useTheme();
  const recap = useRecap(side.role === "CUSTOMER" && side.tier === "BLACK_PLUS");
  if (side.tier !== "BLACK_PLUS" || !recap || recap.eligible !== true || num(recap.jobsCompleted) === 0) return null;
  const trades = TRADES.map((trade) => ({ trade, count: num((recap.tradesBreakdown as Record<string, unknown> | undefined)?.[trade.id]) })).filter((x) => x.count > 0);
  const handymen = num(recap.distinctHandymen);
  const again = num(recap.bookedAgainCount);
  return (
    <Section title={t("membership.recap.title")}>
      <View testID="year-recap" style={{ borderRadius: radius.lg, overflow: "hidden", padding: space[4], gap: space[3], ...frameOf(color, "BLACK_PLUS") }}>
        <TierBackdrop tier="BLACK_PLUS" sheen={false} />
        <AppText variant="lg" weight={700} tone="heroText">
          {tn("membership.recap.jobs", num(recap.jobsCompleted), { window: windowPhrase(num(recap.windowDays) || side.windowDays) })}
        </AppText>
        {trades.length > 0 ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space[2] }}>
            {trades.map(({ trade, count }) => (
              <View key={trade.id} style={{ borderWidth: 1, borderColor: color.heroTextMuted, borderRadius: radius.full, paddingVertical: space[1], paddingHorizontal: space[3] }}>
                <AppText variant="sm" weight={600} tone="heroText">
                  {t("membership.recap.trade", { trade: tradeName(trade.id), count })}
                </AppText>
              </View>
            ))}
          </View>
        ) : null}
        {handymen > 0 ? (
          <AppText tone="heroText">{tn("membership.recap.handymen", handymen)}</AppText>
        ) : null}
        {again > 0 ? (
          <AppText tone="heroText">{tn("membership.recap.again", again)}</AppText>
        ) : null}
        <AppText variant="xs" tone="heroTextMuted">
          {t("membership.recap.private")}
        </AppText>
      </View>
    </Section>
  );
}
