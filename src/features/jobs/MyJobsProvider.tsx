import { createContext, useCallback, useContext, useMemo, useRef, type ReactNode } from "react";
import { jobsApi, type CustomerJob } from "@/api/jobs";
import { useSession, useSessionActions } from "@/auth/SessionProvider";
import { loadedJustNow, useOnEventsConnected, useSignalRefresh } from "@/features/events/EventsContext";
import { authErrorMessage } from "@/features/auth/authErrors";
import { isFinished } from "./jobFormat";
import { LIST_POLL_MS, useLiveData } from "./useLiveData";

export type MyJobsState =
  | { status: "loading" }
  /** `stale`: the last refresh failed, so this is what was loaded before. */
  | { status: "done"; jobs: CustomerJob[]; stale: boolean }
  | { status: "error"; message: string };

export type MyJobs = MyJobsState & {
  /** Throws away what's shown and asks again ("Try again"). */
  reload: () => void;
  /** Asks again, keeping what's shown meanwhile (on focus); may share a request that just started. */
  refresh: () => Promise<void>;
  /** Like `refresh`, but always a new request: for what the person asked for (pull to refresh, "Retry") or after an action. */
  refreshNow: () => Promise<void>;
};

const MyJobsContext = createContext<MyJobs | null>(null);

/** A second ask this soon after one started shares its answer: opening a tab right after the page came back is one request. */
const SHARE_MS = 2_000;

/**
 * The signed-in customer's jobs, loaded once for the whole tab bar: Home, the Jobs tab, the pinned
 * job card and the Jobs badge all read the same list, so there is one request, not one per screen.
 * Loads when the tabs come into focus and keeps up while any job is unfinished. Guests, staff and
 * accounts that are shut behind the date of birth page get an empty list without a request.
 */
export function MyJobsProvider({ children }: { children: ReactNode }) {
  const session = useSession();
  const { getAccessToken } = useSessionActions();
  const userId = session.status === "signedIn" && session.user.ageStatus === "OK" ? session.user.publicId : undefined;
  const inFlight = useRef<{ at: number; promise: Promise<CustomerJob[]> } | undefined>(undefined);

  // Set by `refreshNow` and `reload` below: that one must not reuse a request that started before the action.
  const bypass = useRef(false);

  const load = useCallback(
    (signal: AbortSignal) => {
      if (!userId) return Promise.resolve<CustomerJob[]>([]);
      const skip = bypass.current;
      bypass.current = false;
      const running = inFlight.current;
      let promise: Promise<CustomerJob[]>;
      if (!skip && running && Date.now() - running.at < SHARE_MS) {
        promise = running.promise;
      } else {
        // The shared request belongs to no caller: it has no signal, so one caller leaving can't abort it for another.
        const shared = jobsApi.list(getAccessToken());
        const entry = { at: Date.now(), promise: shared };
        inFlight.current = entry;
        const clear = () => {
          if (inFlight.current === entry) inFlight.current = undefined;
        };
        shared.then(clear, clear);
        promise = shared;
      }
      // Each caller only drops its own answer when it has been aborted.
      return new Promise<CustomerJob[]>((resolve, reject) => {
        const gone = () => reject(new DOMException("Aborted", "AbortError"));
        if (signal.aborted) return gone();
        signal.addEventListener("abort", gone, { once: true });
        promise.then(resolve, reject).finally(() => signal.removeEventListener("abort", gone));
      });
    },
    [userId, getAccessToken],
  );
  const { state, refresh: liveRefresh, reload: liveReload, loadedAt } = useLiveData(load, (jobs) => (jobs.some((j) => !isFinished(j.status)) ? LIST_POLL_MS : undefined));
  // `load` runs synchronously inside these calls, so the flag is consumed there and cleared here either way.
  const refreshNow = useCallback(() => {
    bypass.current = true;
    const done = liveRefresh();
    bypass.current = false;
    return done;
  }, [liveRefresh]);
  // The live stream says something changed (or came back): ask now, not at the next poll.
  // A burst of signals is one request, and a list loaded a moment ago isn't loaded again on connect.
  useSignalRefresh(
    useCallback(() => !!userId, [userId]),
    () => void refreshNow(),
  );
  useOnEventsConnected(() => void (userId && !loadedJustNow(loadedAt.current) && refreshNow()));
  const reload = useCallback(() => {
    bypass.current = true;
    liveReload();
    bypass.current = false;
  }, [liveReload]);

  const value = useMemo<MyJobs>(() => {
    if (!userId) return { status: "done", jobs: [], stale: false, reload, refresh: liveRefresh, refreshNow };
    if (state.status === "done") return { status: "done", jobs: state.data, stale: state.stale, reload, refresh: liveRefresh, refreshNow };
    if (state.status === "error") return { status: "error", message: authErrorMessage(state.error), reload, refresh: liveRefresh, refreshNow };
    return { status: "loading", reload, refresh: liveRefresh, refreshNow };
  }, [userId, state, reload, liveRefresh, refreshNow]);

  return <MyJobsContext.Provider value={value}>{children}</MyJobsContext.Provider>;
}

/** The customer's jobs, from the provider around the tabs. */
export function useMyJobs(): MyJobs {
  const value = useContext(MyJobsContext);
  if (!value) throw new Error("useMyJobs must be used inside MyJobsProvider"); // i18n-ok
  return value;
}
