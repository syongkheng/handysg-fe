import { useCallback } from "react";
import { handymanJobsApi } from "@/api/handymanJobs";
import { useSessionActions } from "@/auth/SessionProvider";
import { Button, EmptyState, SkeletonList, useRegisterRefresh } from "@/components";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { StaleNote } from "@/features/jobs/StaleNote";
import { JOB_POLL_MS, useLiveData } from "@/features/jobs/useLiveData";
import { useOpenOnce } from "@/hooks/useOpenOnce";
import { AvailableCard } from "./AvailableCard";
import { useRecheckAccess } from "./useRecheckAccess";

/** Open jobs for the handyman's approved trades. */
export function AvailableList() {
  const { getAccessToken } = useSessionActions();
  const open = useOpenOnce();
  const { state, refresh, reload } = useLiveData(
    useCallback((signal: AbortSignal) => handymanJobsApi.available(getAccessToken(), signal), [getAccessToken]),
    () => JOB_POLL_MS,
  );

  useRegisterRefresh(refresh);
  useRecheckAccess(state.status === "error" ? state.error : undefined);

  if (state.status === "loading") return <SkeletonList label="Loading open jobs" />;
  if (state.status === "error") {
    return (
      <>
        <Notice title="Couldn’t load open jobs">{authErrorMessage(state.error)}</Notice>
        <Button label="Try again" variant="secondary" onPress={reload} />
      </>
    );
  }
  const { jobs } = state.data;
  return (
    <>
      {state.stale ? <StaleNote onRetry={refresh} /> : null}
      {jobs.length === 0 ? (
        <EmptyState icon="briefcase" title="No open jobs right now">
          Jobs for your trades show up here.
        </EmptyState>
      ) : null}
      {jobs.map((job) => (
        <AvailableCard key={job.id} job={job} onPress={() => open({ pathname: "/work/[id]", params: { id: job.id } })} />
      ))}
    </>
  );
}
