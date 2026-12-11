import { View } from "react-native";
import type { AvailableJob } from "@/api/handymanJobs";
import { AppText, Icon, PressableCard, StatusPill } from "@/components";
import { enoughOffersText } from "./offerText";
import { TradeIconChip } from "@/features/handyman/TradeIconChip";
import { TRADES } from "@/features/home/trades";
import { formatFee, jobTitle, photoCountText, postedAgo, tradeName, whenLabel } from "@/features/jobs/jobFormat";
import { useT } from "@/i18n";
import { size, space, useTheme } from "@/theme";

/** An open job a handyman could take: what it is, roughly where, when, and the call-out fee. */
export function AvailableCard({ job, onPress }: { job: AvailableJob; onPress: () => void }) {
  const { color } = useTheme();
  const { t } = useT();
  const trade = TRADES.find((t) => t.id === job.trade);
  const title = jobTitle(job.description);
  const meta = `${tradeName(job.trade)} · ${job.area}`;
  const when = job.photoCount ? `${whenLabel(job)} · ${photoCountText(job.photoCount)}` : whenLabel(job);
  const posted = postedAgo(job.openSince);
  const footnote = job.photoCount ? `${posted} · ${photoCountText(job.photoCount)}` : posted;
  const fee = t("work.callOutFee", { fee: formatFee(job.callOutFeeCents) });
  const urgent = job.urgency === "URGENT";
  const enough = job.enoughOffers === true;
  const preferred = job.preferred ? t("work.preferredArea") : "";
  return (
    <PressableCard
      accessibilityRole="button"
      accessibilityLabel={[title, meta, when, posted, fee, preferred, enough ? enoughOffersText() : ""].filter(Boolean).join(". ")}
      accessibilityHint={t("work.opensJob")}
      onPress={onPress}
      style={{ gap: space[3] }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: space[3] }}>
        {trade ? <TradeIconChip trade={trade} /> : null}
        <View style={{ flex: 1 }}>
          <AppText variant="xs" tone="textMuted">
            {tradeName(job.trade)}
          </AppText>
          <AppText weight={600} numberOfLines={2}>
            {title}
          </AppText>
        </View>
        <Icon name="chevronRight" size={size.iconSm} color={color.textMuted} />
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space[3] }}>
        <Fact label={t("work.when")} value={whenLabel(job)} />
        <Fact label={t("work.area")} value={job.area} />
      </View>
      <View style={{ height: 1, backgroundColor: color.border }} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: space[2] }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space[2] }}>
          {urgent ? <StatusPill label={t("work.urgent")} tone="warning" icon="bolt" /> : <StatusPill label={t("work.scheduled")} tone="neutral" icon="calendar" />}
          {enough ? <StatusPill label={t("work.enoughOffers")} tone="neutral" icon="alert" /> : null}
          {job.preferred ? <StatusPill label={t("work.yourArea")} tone="info" icon="pin" /> : null}
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <AppText variant="xs" tone="textMuted">
            {t("workjob.callOutFee")}
          </AppText>
          <AppText weight={700}>{formatFee(job.callOutFeeCents)}</AppText>
        </View>
      </View>
      <AppText variant="xs" tone="textMuted">
        {footnote}
      </AppText>
    </PressableCard>
  );
}

/** A small label over the value a handyman decides on; wraps rather than clips. */
function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: "40%", gap: space[1] }}>
      <AppText variant="xs" tone="textMuted">
        {label}
      </AppText>
      <AppText variant="sm" weight={600}>
        {value}
      </AppText>
    </View>
  );
}
