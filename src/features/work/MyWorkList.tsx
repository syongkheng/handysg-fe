import { View } from "react-native";
import type { HandymanJob } from "@/api/handymanJobs";
import { AppText, Button, EmptyState, SkeletonList, useRegisterRefresh } from "@/components";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { isFinished } from "@/features/jobs/jobFormat";
import { JobRow } from "@/features/jobs/JobRow";
import { StaleNote } from "@/features/jobs/StaleNote";
import { useHandymanJobs } from "./HandymanJobsProvider";
import { useRecheckAccess } from "@/features/work/useRecheckAccess";
import { useOpenOnce } from "@/hooks/useOpenOnce";
import { useT } from "@/i18n";
import { space } from "@/theme";

/** The jobs this handyman holds, then the ones that are over. */
export function MyWorkList() {
  // Shared with the Active job panel: the tab bar loads these once.
  const state = useHandymanJobs();
  const { t } = useT();
  const { refresh, reload } = state;

  useRegisterRefresh(refresh);
  useRecheckAccess(state.status === "error" ? state.error : undefined);

  if (state.status === "loading") return <SkeletonList label={t("workjob.mywork.loading")} />;
  if (state.status === "error") {
    return (
      <>
        <Notice title={t("workjob.mywork.cantLoad")}>{authErrorMessage(state.error)}</Notice>
        <Button label={t("common.tryAgain")} variant="secondary" onPress={reload} />
      </>
    );
  }
  const jobs = state.jobs;
  return (
    <>
      {state.stale ? <StaleNote onRetry={refresh} /> : null}
      {jobs.length === 0 ? (
        <EmptyState icon="briefcase" title={t("workjob.mywork.noJobs")}>
          {t("workjob.mywork.noJobsBody")}
        </EmptyState>
      ) : null}
      <Group title={t("workjob.mywork.active")} jobs={jobs.filter((j) => !isFinished(j.status))} />
      <Group title={t("workjob.mywork.past")} jobs={jobs.filter((j) => isFinished(j.status))} />
    </>
  );
}

function Group({ title, jobs }: { title: string; jobs: HandymanJob[] }) {
  const open = useOpenOnce();
  if (jobs.length === 0) return null;
  return (
    <View style={{ gap: space[3] }}>
      <AppText variant="md" weight={600} accessibilityRole="header">
        {title}
      </AppText>
      {jobs.map((job) => (
        <JobRow key={job.id} job={job} side="HANDYMAN" onPress={() => open({ pathname: "/work/[id]", params: { id: job.id } })} />
      ))}
    </View>
  );
}
