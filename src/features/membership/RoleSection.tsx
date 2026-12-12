import { View } from "react-native";
import type { MembershipSide } from "@/api/membership";
import { AppText, Card, Section } from "@/components";
import { useT } from "@/i18n";
import { radius, space, useTheme } from "@/theme";
import { Journey } from "./Journey";
import { MembershipHero } from "./MembershipHero";
import { MembershipCta } from "./MembershipCta";
import { Milestones } from "./Milestones";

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

/** One side's membership page content: the hero, the journey, the milestones and the planned benefits. */
export function RoleSection({ side }: { side: MembershipSide }) {
  return (
    <View style={{ gap: space[6] }}>
      <MembershipHero side={side} />
      <MembershipCta side={side} />
      <Journey side={side} />
      <Milestones side={side} />
      <Benefits side={side} />
    </View>
  );
}
