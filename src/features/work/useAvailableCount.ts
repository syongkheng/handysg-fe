import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "@/api/ApiError";
import { handymanJobsApi } from "@/api/handymanJobs";
import { useSession, useSessionActions } from "@/auth/SessionProvider";
import { useHandymanAccess } from "@/features/handyman/useIsApprovedHandyman";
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
 * The number of open jobs this handyman could take, for the badge on the Work tab. Only asked for
 * while the account's access is exactly "approved": a lapsed handyman has the tab but no number and
 * no request. Asked on focus, every `AVAILABLE_COUNT_POLL_MS` in the foreground, on coming back to
 * the app and when `refreshAvailableCount()` is called. A refusal clears it and has the access
 * checked again; any other failure keeps the last number. Zero is no badge.
 */
export function useAvailableCount(): number {
  const session = useSession();
  const { getAccessToken } = useSessionActions();
  const { access, recheck } = useHandymanAccess();
  const userId = session.status === "signedIn" && session.user.type === "CUSTOMER" ? session.user.publicId : undefined;
  const enabled = !!userId && access === "approved";
  const [held, setHeld] = useState<{ userId: string; count: number }>();
  const last = useRef({ at: 0, running: false });

  const refresh = useCallback(
    async (force?: boolean) => {
      if (!userId || !enabled || last.current.running || (!force && Date.now() - last.current.at < MIN_GAP_MS)) return;
      last.current = { at: Date.now(), running: true };
      try {
        const { count } = await handymanJobsApi.availableCount(getAccessToken());
        setHeld({ userId, count });
      } catch (e) {
        if (e instanceof ApiError && e.httpStatus === 403) {
          setHeld(undefined);
          void recheck();
        }
      } finally {
        last.current.running = false;
      }
    },
    [userId, enabled, getAccessToken, recheck],
  );

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );
  usePolling(() => refresh(), enabled ? AVAILABLE_COUNT_POLL_MS : undefined);
  useEffect(() => {
    refreshers.add(refresh);
    return () => {
      refreshers.delete(refresh);
    };
  }, [refresh]);

  return enabled && held?.userId === userId ? held.count : 0;
}
