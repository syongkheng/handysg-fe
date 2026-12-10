import { useCallback } from "react";
import { handymanJobsApi, type MyOffer } from "@/api/handymanJobs";
import { useSessionActions } from "@/auth/SessionProvider";
import { JOB_POLL_MS, useLiveData } from "@/features/jobs/useLiveData";

/**
 * The handyman's offers. `data` is null when the server has offers off (the app then shows nothing of
 * them and stops asking). Any live signal asks again: being chosen, passed over or declined arrive that way.
 */
export function useMyOffers(enabled: boolean) {
  const { getAccessToken } = useSessionActions();
  return useLiveData<MyOffer[] | null>(
    useCallback(async (signal: AbortSignal) => (enabled ? ((await handymanJobsApi.offers(getAccessToken(), signal)) ?? null) : null), [enabled, getAccessToken]),
    (offers) => (offers ? JOB_POLL_MS : undefined),
    { signals: "any" },
  );
}

/** Offers still waiting for the customer: the only ones that count towards the badge. */
export const waitingOffers = (offers: readonly MyOffer[] | null | undefined): MyOffer[] => (offers ?? []).filter((o) => o.status === "ACTIVE");
