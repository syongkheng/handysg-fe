import { createContext, useCallback, useContext, useMemo, useRef, type ReactNode } from "react";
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

export type MyJobs = MyJobsState & {
  /** Throws away what's shown and asks again ("Try again"). */
  reload: () => void;
  /** Asks again, keeping what's shown meanwhile (pull to refresh, "Retry"). */
  refresh: () => Promise<void>;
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
  const userId = session.status === "signedIn" && session.user.type === "CUSTOMER" && session.user.ageStatus === "OK" ? session.user.publicId : undefined;
  const inFlight = useRef<{ at: number; promise: Promise<CustomerJob[]> } | undefined>(undefined);

  const load = useCallback(
    (signal: AbortSignal) => {
      if (!userId) return Promise.resolve<CustomerJob[]>([]);
      const running = inFlight.current;
      if (running && Date.now() - running.at < SHARE_MS) return running.promise;
      const promise = jobsApi.list(getAccessToken(), signal);
      const entry = { at: Date.now(), promise };
      inFlight.current = entry;
      const clear = () => {
        if (inFlight.current === entry) inFlight.current = undefined;
      };
      promise.then(clear, clear);
      return promise;
    },
    [userId, getAccessToken],
  );
  const { state, refresh, reload } = useLiveData(load, (jobs) => (jobs.some((j) => !isFinished(j.status)) ? LIST_POLL_MS : undefined));

  const value = useMemo<MyJobs>(() => {
    if (!userId) return { status: "done", jobs: [], stale: false, reload, refresh };
    if (state.status === "done") return { status: "done", jobs: state.data, stale: state.stale, reload, refresh };
    if (state.status === "error") return { status: "error", message: authErrorMessage(state.error), reload, refresh };
    return { status: "loading", reload, refresh };
  }, [userId, state, reload, refresh]);

  return <MyJobsContext.Provider value={value}>{children}</MyJobsContext.Provider>;
}

/** The customer's jobs, from the provider around the tabs. */
export function useMyJobs(): MyJobs {
  const value = useContext(MyJobsContext);
  if (!value) throw new Error("useMyJobs must be used inside MyJobsProvider");
  return value;
}
