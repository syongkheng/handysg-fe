import { useRouter } from "expo-router";
import type { MembershipSide } from "@/api/membership";
import { AppText, Button, Card } from "@/components";
import { useT } from "@/i18n";
import { tierName, windowPhrase } from "./membershipText";

/**
 * A calm nudge to use HandySG when there is a need, in plain facts: a customer can book a job, a handyman can see open jobs,
 * and what counts toward the level (only jobs confirmed as completed in the counting window). No pressure, no timers, no
 * promise of anything: benefits stay planned.
 */
export function MembershipCta({ side }: { side: MembershipSide }) {
  const { t } = useT();
  const router = useRouter();
  const window = windowPhrase(side.windowDays);
  const customer = side.role === "CUSTOMER";
  const body = side.next
    ? t(customer ? "membership.cta.customerBody" : "membership.cta.handymanBody", { tier: tierName(side.next.tier, side.role), window })
    : t("membership.cta.topBody", { window });
  return (
    <Card>
      <AppText weight={600}>{t(customer ? "membership.cta.customerTitle" : "membership.cta.handymanTitle")}</AppText>
      <AppText variant="sm" tone="textMuted">
        {body}
      </AppText>
      <Button label={t(customer ? "membership.cta.customerButton" : "membership.cta.handymanButton")} onPress={() => router.push(customer ? "/" : "/work")} />
    </Card>
  );
}
