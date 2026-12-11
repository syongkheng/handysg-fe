import { View } from "react-native";
import { offersOn, type AvailableJob } from "@/api/handymanJobs";
import { AppText, Card, Icon, Section, StatusPill } from "@/components";
import { formatFee, formatWhen, photoCountText, tradeName, whenLabel } from "@/features/jobs/jobFormat";
import { useT } from "@/i18n";
import { size, space, useTheme } from "@/theme";
import { FactRow } from "@/features/jobs/FactRow";

/** An open job before accepting: the problem, roughly where, when and the fee. No address, no customer. */
export function PreviewJob({ job }: { job: AvailableJob }) {
  const { color } = useTheme();
  const { t } = useT();
  const after = offersOn(job) ? t("workjob.preview.afterChosen") : t("workjob.preview.afterAccept");
  return (
    <>
      <View style={{ gap: space[3] }}>
        {job.urgency === "URGENT" ? <StatusPill label={t("workjob.preview.urgent")} tone="warning" icon="bolt" /> : null}
        <AppText variant="2xl" accessibilityRole="header">
          {t("workjob.tradeJob", { trade: tradeName(job.trade) })}
        </AppText>
        <AppText tone="textMuted">{t("workjob.openSince", { when: formatWhen(job.openSince) })}</AppText>
      </View>
      <Section title={t("workjob.preview.problem")}>
        <Card>
          <AppText>{job.description}</AppText>
          {job.photoCount ? (
            <AppText variant="xs" tone="textMuted">
              {t(job.photoCount === 1 ? "workjob.preview.photosOne" : "workjob.preview.photosMany", { photos: photoCountText(job.photoCount), after })}
            </AppText>
          ) : null}
        </Card>
      </Section>
      <Section title={t("workjob.preview.whereWhen")}>
        <Card>
          <FactRow label={t("workjob.area")} value={job.area} />
          <FactRow label={t("workjob.when")} value={whenLabel(job)} />
          <View style={{ flexDirection: "row", gap: space[2] }}>
            <Icon name="lock" size={size.iconSm} color={color.textMuted} />
            <AppText variant="xs" tone="textMuted" style={{ flex: 1 }}>
              {t("workjob.preview.hiddenUntil", { after })}
            </AppText>
          </View>
        </Card>
      </Section>
      <Section title={t("workjob.preview.pay")}>
        <Card>
          <FactRow label={t("workjob.callOutFee")} value={formatFee(job.callOutFeeCents)} />
          <AppText variant="xs" tone="textMuted">
            {t("workjob.preview.quoteNote")}
          </AppText>
          <AppText variant="xs" tone="textMuted">
            {t("workjob.preview.noPayment")}
          </AppText>
        </Card>
      </Section>
    </>
  );
}
