import { useCallback, useEffect, useState } from "react";
import { handymanJobsApi } from "@/api/handymanJobs";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppText, Button, EmptyState, FilterChips, SkeletonList, useRegisterRefresh } from "@/components";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { StaleNote } from "@/features/jobs/StaleNote";
import { JOB_POLL_MS, useLiveData } from "@/features/jobs/useLiveData";
import { useOpenOnce } from "@/hooks/useOpenOnce";
import { AvailableCard } from "./AvailableCard";
import { AVAILABLE_FILTERS, EMPTY_FILTER_TEXT, filterAvailable, type AvailableFilter } from "./availableFilter";
import { refreshAvailableCount } from "./useAvailableCount";
import { useRecheckAccess } from "./useRecheckAccess";

/** Open jobs for the handyman's approved trades. */
export function AvailableList() {
  const { getAccessToken } = useSessionActions();
  const open = useOpenOnce();
  const { state, refresh, reload } = useLiveData(
    useCallback((signal: AbortSignal) => handymanJobsApi.available(getAccessToken(), signal), [getAccessToken]),
    () => JOB_POLL_MS,
    // Signals only cover my own jobs, not new open ones: keep polling at the normal rate.
    { steady: true },
  );

  const [filter, setFilter] = useState<AvailableFilter>("ALL");

  useRegisterRefresh(refresh);
  // The Work tab's number and this list must agree: ask again when the list first loads and whenever its jobs change.
  const ids = state.status === "done" ? state.data.jobs.map((j) => j.id).join(",") : undefined;
  useEffect(() => {
    if (ids !== undefined) refreshAvailableCount();
  }, [ids]);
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
  const all = state.data.jobs;
  const jobs = filterAvailable(all, filter);
  return (
    <>
      {state.stale ? <StaleNote onRetry={refresh} /> : null}
      {all.length === 0 ? (
        <EmptyState icon="briefcase" title="No open jobs right now">
          Jobs for your trades show up here.
        </EmptyState>
      ) : (
        <FilterChips label="Show" options={AVAILABLE_FILTERS} value={filter} onChange={setFilter} />
      )}
      {all.length > 0 && jobs.length === 0 && filter !== "ALL" ? (
        <EmptyState icon="briefcase" title={EMPTY_FILTER_TEXT[filter].title}>
          {EMPTY_FILTER_TEXT[filter].body}
        </EmptyState>
      ) : null}
      {jobs.length > 0 ? (
        <AppText variant="xs" tone="textMuted">
          Urgent first, then your areas, then soonest.
        </AppText>
      ) : null}
      {jobs.map((job) => (
        <AvailableCard key={job.id} job={job} onPress={() => open({ pathname: "/work/[id]", params: { id: job.id } })} />
      ))}
    </>
  );
}
