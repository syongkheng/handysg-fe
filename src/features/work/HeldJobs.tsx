import { useCallback } from "react";
import { View } from "react-native";
import { handymanJobsApi, type HeldJob } from "@/api/handymanJobs";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppText, Button, Card, Section, StatusPill } from "@/components";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { formatWhen, jobStatusPill, tradeName } from "@/features/jobs/jobFormat";
import { useLiveData } from "@/features/jobs/useLiveData";
import { ReportEntry } from "@/features/report/ReportEntry";
import { useT } from "@/i18n";
import { space } from "@/theme";

/**
 * What a suspended handyman can still see of their jobs: those still on them (which they can only
 * report) and those staff closed, with the reason. With `only`, just that job, for its own page;
 * if it isn't in the list, the way to report it stays.
 */
export function HeldJobs({ only }: { only?: string }) {
  const { getAccessToken } = useSessionActions();
  const { t } = useT();
  const { state, reload } = useLiveData(useCallback((signal: AbortSignal) => handymanJobsApi.held(getAccessToken(), signal), [getAccessToken]));
  const report = only ? <ReportEntry side="HANDYMAN" jobId={only} reported={false} /> : null;

  if (state.status === "loading") return <AppText tone="textMuted">{only ? t("workjob.held.loadingJob") : t("workjob.held.loadingJobs")}</AppText>;
  if (state.status === "error") {
    return (
      <>
        <Notice title={only ? t("workjob.held.cantLoadJob") : t("workjob.held.cantLoadJobs")}>{authErrorMessage(state.error)}</Notice>
        <Button label={t("common.tryAgain")} variant="secondary" onPress={reload} />
        {report}
      </>
    );
  }
  const jobs = only ? state.data.filter((j) => j.id === only) : state.data;
  if (jobs.length === 0) return report;
  const still = jobs.filter((j) => !j.staffClose);
  const closed = jobs.filter((j) => j.staffClose);
  return (
    <>
      {still.length ? (
        <Section title={t("workjob.held.stillTitle")}>
          <AppText variant="sm" tone="textMuted">
            {t("workjob.held.stillBody")}
          </AppText>
          {still.map((j) => (
            <HeldCard key={j.id} job={j} />
          ))}
        </Section>
      ) : null}
      {closed.length ? (
        <Section title={t("workjob.held.closedTitle")}>
          {closed.map((j) => (
            <HeldCard key={j.id} job={j} />
          ))}
        </Section>
      ) : null}
    </>
  );
}

function HeldCard({ job }: { job: HeldJob }) {
  const { t } = useT();
  const pill = jobStatusPill({ status: job.status, trade: job.trade, visitStatus: "NONE", cancellation: null }, "HANDYMAN");
  return (
    <Card>
      <View style={{ gap: space[2] }}>
        <AppText weight={600}>{t("workjob.tradeJob", { trade: tradeName(job.trade) })}</AppText>
        <StatusPill label={pill.label} tone={pill.tone} icon={pill.icon} />
        <AppText variant="xs" tone="textMuted">{t(job.staffClose ? "workjob.held.closedWhen" : "workjob.held.changedWhen", { when: formatWhen(job.staffClose?.at ?? job.statusChangedAt) })}</AppText>
        {job.staffClose ? <AppText>{job.staffClose.reason ? t("workjob.held.reason", { reason: job.staffClose.reason }) : t("workjob.held.noReason")}</AppText> : null}
      </View>
      <ReportEntry side="HANDYMAN" jobId={job.id} reported={job.reportOpen} />
    </Card>
  );
}
