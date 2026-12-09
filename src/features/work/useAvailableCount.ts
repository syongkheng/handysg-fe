import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "@/api/ApiError";
import { handymanJobsApi } from "@/api/handymanJobs";
import { useSession, useSessionActions } from "@/auth/SessionProvider";
import { loadedJustNow, useOnEventsConnected, useSignalRefresh } from "@/features/events/EventsContext";
import type { HandymanAccess } from "@/features/handyman/access";
import { usePolling } from "@/hooks/usePolling";

/** How often the Work tab's number is checked while the app is open. The server allows far more. */
export const AVAILABLE_COUNT_POLL_MS = 45_000;
/** Whatever asks, the server is not asked more often than this. */
const MIN_GAP_MS = 3_000;

type Refresher = (force?: boolean) => Promise<void>;
const refreshers = new Set<Refresher>();

/** The open-job list changed, or the handyman accepted or passed a job: bring the Work tab's number in line. */
export function refreshAvailableCount() {
  refreshers.forEach((r) => void r(true));
}

/**
 * The number of open jobs this handyman could take, for the badge on the Work tab. The caller owns
 * the access check (one `useHandymanAccess()` for the tab bar) and passes it in. Only asked for
 * while the account's access is exactly "approved" and the account's age is settled: a lapsed handyman has the tab but no number and
 * no request. Asked on focus, every `AVAILABLE_COUNT_POLL_MS` in the foreground, on coming back to
 * the app and when `refreshAvailableCount()` is called. A refusal clears it and has the access
 * checked again; any other failure keeps the last number. Zero is no badge.
 */
export function useAvailableCount(access: HandymanAccess, recheck: () => Promise<void>): number {
  const session = useSession();
  const { getAccessToken } = useSessionActions();
  const userId = session.status === "signedIn" && session.user.type === "CUSTOMER" && session.user.ageStatus === "OK" ? session.user.publicId : undefined;
  const enabled = !!userId && access === "approved";
  const [held, setHeld] = useState<{ userId: string; count: number }>();
  const last = useRef({ at: 0, doneAt: 0, running: false, queued: false });

  const refresh = useCallback(
    async (force?: boolean) => {
      if (!userId || !enabled) return;
      const state = last.current;
      if (state.running) {
        // The answer in flight may predate what was just done: ask once more when it lands.
        if (force) state.queued = true;
        return;
      }
      if (!force && Date.now() - state.at < MIN_GAP_MS) return;
      state.running = true;
      try {
        do {
          state.queued = false;
          state.at = Date.now();
          try {
            const { count } = await handymanJobsApi.availableCount(getAccessToken());
            setHeld({ userId, count });
            state.doneAt = Date.now();
          } catch (e) {
            if (e instanceof ApiError && e.httpStatus === 403) {
              setHeld(undefined);
              void recheck();
            }
          }
        } while (state.queued);
      } finally {
        state.running = false;
      }
    },
    [userId, enabled, getAccessToken, recheck],
  );

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );
  // No signal says a new job opened, so this poll keeps its rate while the stream is connected.
  usePolling(() => refresh(), enabled ? AVAILABLE_COUNT_POLL_MS : undefined, { steady: true });
  // My own jobs changed (a handyman's limit, a job reopened) or the stream came back: bring the number in line.
  useSignalRefresh(
    useCallback(() => true, []),
    () => void refresh(true),
  );
  useOnEventsConnected(() => {
    if (!loadedJustNow(last.current.doneAt)) void refresh(true);
  });
  useEffect(() => {
    refreshers.add(refresh);
    return () => {
      refreshers.delete(refresh);
    };
  }, [refresh]);

  return enabled && held?.userId === userId ? held.count : 0;
}
