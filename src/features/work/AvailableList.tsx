import { useCallback } from "react";
import { handymanJobsApi } from "@/api/handymanJobs";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppText, Button } from "@/components";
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

  useRecheckAccess(state.status === "error" ? state.error : undefined);

  if (state.status === "loading") return <AppText tone="textMuted">Loading open jobs…</AppText>;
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
      {jobs.length === 0 ? <AppText tone="textMuted">No open jobs for your trades right now.</AppText> : null}
      {jobs.map((job) => (
        <AvailableCard key={job.id} job={job} onPress={() => open({ pathname: "/work/[id]", params: { id: job.id } })} />
      ))}
    </>
  );
}
