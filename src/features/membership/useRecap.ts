import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { membershipApi, type MembershipRecap } from "@/api/membership";
import { useSessionActions } from "@/auth/SessionProvider";

/**
 * The year recap, quietly: `undefined` while loading, `null` when the server is older, has membership off, or the request fails
 * (nothing is shown and nothing is said). Reloads on focus.
 */
export function useRecap(enabled: boolean): MembershipRecap | null | undefined {
  const { getAccessToken } = useSessionActions();
  const [recap, setRecap] = useState<MembershipRecap | null>();
  useFocusEffect(
    useCallback(() => {
      if (!enabled) return;
      const controller = new AbortController();
      membershipApi
        .recap(getAccessToken(), controller.signal)
        .then(setRecap)
        .catch(() => {
          if (!controller.signal.aborted) setRecap((prev) => prev ?? null);
        });
      return () => controller.abort();
    }, [enabled, getAccessToken]),
  );
  return recap;
}
