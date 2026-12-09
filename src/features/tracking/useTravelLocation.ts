import { useCallback, useRef } from "react";
import { ApiError } from "@/api/ApiError";
import { jobLocationApi, type TravelLocation } from "@/api/location";
import { useSessionActions } from "@/auth/SessionProvider";
import { useLiveData } from "@/features/jobs/useLiveData";

/** How often the customer's page asks where the handyman is, while it is open and the job is on the way. */
export const LOCATION_POLL_MS = 4000;
/** After "too many requests", no asking for this long: the last answer stays on show. */
export const LOCATION_BACKOFF_MS = 15_000;

/**
 * Where the handyman is. Asks when the screen comes into focus and every few seconds after, only
 * while the screen is focused and the app in front (useLiveData does this with chained timers, so
 * requests never stack). Mount it only while the job is on the way.
 */
export function useTravelLocation(jobId: string) {
  const { getAccessToken } = useSessionActions();
  const last = useRef<TravelLocation>(undefined);
  const pausedUntil = useRef(0);
  const load = useCallback(
    async (signal: AbortSignal) => {
      if (last.current && Date.now() < pausedUntil.current) return last.current;
      try {
        last.current = await jobLocationApi.get(jobId, getAccessToken(), signal);
        return last.current;
      } catch (e) {
        if (e instanceof ApiError && e.httpStatus === 429) {
          pausedUntil.current = Date.now() + LOCATION_BACKOFF_MS;
          if (last.current) return last.current;
        }
        throw e;
      }
    },
    [jobId, getAccessToken],
  );
  return useLiveData(load, () => LOCATION_POLL_MS, { steady: true }).state;
}
