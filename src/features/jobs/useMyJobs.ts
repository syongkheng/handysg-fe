import { useCallback } from "react";
import { jobsApi, type CustomerJob } from "@/api/jobs";
import { useSession, useSessionActions } from "@/auth/SessionProvider";
import { authErrorMessage } from "@/features/auth/authErrors";
import { isFinished } from "./jobFormat";
import { LIST_POLL_MS, useLiveData } from "./useLiveData";

export type MyJobsState =
  | { status: "loading" }
  /** `stale`: the last refresh failed, so this is what was loaded before. */
  | { status: "done"; jobs: CustomerJob[]; stale: boolean }
  | { status: "error"; message: string };

/**
 * The signed-in customer's jobs, newest first. Reloads whenever the screen comes into focus, so a
 * job posted from the booking screen shows up on return, and keeps up while it's open and any job
 * is unfinished. Guests get an empty list without a request.
 */
export function useMyJobs(): MyJobsState & { reload: () => void; refresh: () => void } {
  const session = useSession();
  const { getAccessToken } = useSessionActions();
  const userId = session.status === "signedIn" ? session.user.publicId : undefined;
  const load = useCallback(
    (signal: AbortSignal) => (userId ? jobsApi.list(getAccessToken(), signal) : Promise.resolve<CustomerJob[]>([])),
    [userId, getAccessToken],
  );
  const { state, refresh, reload } = useLiveData(load, (jobs) => (jobs.some((j) => !isFinished(j.status)) ? LIST_POLL_MS : undefined));

  if (!userId) return { status: "done", jobs: [], stale: false, reload, refresh };
  if (state.status === "done") return { status: "done", jobs: state.data, stale: state.stale, reload, refresh };
  if (state.status === "error") return { status: "error", message: authErrorMessage(state.error), reload, refresh };
  return { status: "loading", reload, refresh };
}
