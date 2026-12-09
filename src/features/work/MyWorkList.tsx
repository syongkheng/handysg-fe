import { useCallback } from "react";
import { View } from "react-native";
import { handymanJobsApi, type HandymanJob } from "@/api/handymanJobs";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppText, Button, EmptyState, SkeletonList, useRegisterRefresh } from "@/components";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { isFinished } from "@/features/jobs/jobFormat";
import { JobRow } from "@/features/jobs/JobRow";
import { StaleNote } from "@/features/jobs/StaleNote";
import { JOB_POLL_MS, useLiveData } from "@/features/jobs/useLiveData";
import { useRecheckAccess } from "@/features/work/useRecheckAccess";
import { useOpenOnce } from "@/hooks/useOpenOnce";
import { space } from "@/theme";

/** The jobs this handyman holds, then the ones that are over. */
export function MyWorkList() {
  const { getAccessToken } = useSessionActions();
  const { state, refresh, reload } = useLiveData(
    useCallback((signal: AbortSignal) => handymanJobsApi.list(getAccessToken(), signal), [getAccessToken]),
    (jobs) => (jobs.some((j) => !isFinished(j.status)) ? JOB_POLL_MS : undefined),
  );

  useRegisterRefresh(refresh);
  useRecheckAccess(state.status === "error" ? state.error : undefined);

  if (state.status === "loading") return <SkeletonList label="Loading your work" />;
  if (state.status === "error") {
    return (
      <>
        <Notice title="Couldn’t load your work">{authErrorMessage(state.error)}</Notice>
        <Button label="Try again" variant="secondary" onPress={reload} />
      </>
    );
  }
  const jobs = state.data;
  return (
    <>
      {state.stale ? <StaleNote onRetry={refresh} /> : null}
      {jobs.length === 0 ? (
        <EmptyState icon="briefcase" title="No jobs yet">
          Jobs you accept show up here.
        </EmptyState>
      ) : null}
      <Group title="Active" jobs={jobs.filter((j) => !isFinished(j.status))} />
      <Group title="Past" jobs={jobs.filter((j) => isFinished(j.status))} />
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
