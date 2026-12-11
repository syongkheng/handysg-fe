import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import { handymanJobsApi, type HandymanJob } from "@/api/handymanJobs";
import { useSession, useSessionActions } from "@/auth/SessionProvider";
import { loadedJustNow, useOnEventsConnected, useSignalRefresh } from "@/features/events/EventsContext";
import type { HandymanAccess } from "@/features/handyman/access";
import { isFinished } from "@/features/jobs/jobFormat";
import { JOB_POLL_MS, useLiveData } from "@/features/jobs/useLiveData";

export type HandymanJobsState =
  | { status: "loading" }
  /** `stale`: the last refresh failed, so this is what was loaded before. */
  | { status: "done"; jobs: HandymanJob[]; stale: boolean }
  | { status: "error"; error: unknown };

export type HandymanJobs = HandymanJobsState & {
  /** Throws away what's shown and asks again ("Try again"). */
  reload: () => void;
  /** Asks again, keeping what's shown meanwhile. */
  refresh: () => Promise<void>;
};

const HandymanJobsContext = createContext<HandymanJobs | null>(null);

/**
 * The jobs this handyman holds, loaded once for the whole tab bar: My work and the Active job panel
 * read the same list, so there is one request, not one per screen. Only an account with Work
 * (`access` approved or lapsed, the one check the tab bar makes) and a settled age asks; guests,
 * staff, suspended and non-handymen get an empty list without a request. Loads when the tabs come
 * into focus and keeps up in the foreground while any job is unfinished.
 */
export function HandymanJobsProvider({ access, children }: { access: HandymanAccess; children: ReactNode }) {
  const session = useSession();
  const { getAccessToken } = useSessionActions();
  const userId = session.status === "signedIn" && session.user.type === "CUSTOMER" && session.user.ageStatus === "OK" ? session.user.publicId : undefined;
  // A new account is a new `load`, so a new list: nothing of the last person's is shown.
  const enabled = !!userId && (access === "approved" || access === "lapsed");

  const load = useCallback(
    (signal: AbortSignal) => (enabled && userId ? handymanJobsApi.list(getAccessToken(), signal) : Promise.resolve<HandymanJob[]>([])),
    [enabled, userId, getAccessToken],
  );
  const { state, refresh, reload, loadedAt } = useLiveData(load, (jobs) => (jobs.some((j) => !isFinished(j.status)) ? JOB_POLL_MS : undefined));
  // The live stream says something changed (or came back): ask now, not at the next poll.
  useSignalRefresh(
    useCallback(() => enabled, [enabled]),
    () => void refresh(),
  );
  useOnEventsConnected(() => void (enabled && !loadedJustNow(loadedAt.current) && refresh()));

  const value = useMemo<HandymanJobs>(() => {
    if (!enabled) return { status: "done", jobs: [], stale: false, refresh, reload };
    if (state.status === "done") return { status: "done", jobs: state.data, stale: state.stale, refresh, reload };
    if (state.status === "error") return { status: "error", error: state.error, refresh, reload };
    return { status: "loading", refresh, reload };
  }, [enabled, state, refresh, reload]);

  return <HandymanJobsContext.Provider value={value}>{children}</HandymanJobsContext.Provider>;
}

/** The handyman's jobs, from the provider around the tabs. */
export function useHandymanJobs(): HandymanJobs {
  const value = useContext(HandymanJobsContext);
  if (!value) throw new Error("useHandymanJobs must be used inside HandymanJobsProvider"); // i18n-ok
  return value;
}
