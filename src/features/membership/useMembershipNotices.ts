import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { membershipApi, type MembershipNotices as Notices } from "@/api/membership";
import { useSessionActions } from "@/auth/SessionProvider";
import { authErrorMessage } from "@/features/auth/authErrors";
import { useSignalRefresh } from "@/features/events/EventsContext";
import { isMembershipSignal } from "@/features/events/eventStream";

/**
 * The membership updates for the Membership page (loaded once there, for the list and the level-up moment). Opening the
 * page marks them read; the ones that were new stay marked "New" while it is open. `null` when the server has membership
 * off, `undefined` while loading. A refresh that fails keeps what was shown.
 */
export function useMembershipNotices(): { notices: Notices | null | undefined; error?: string } {
  const { getAccessToken } = useSessionActions();
  const [notices, setNotices] = useState<Notices | null>();
  const [error, setError] = useState<string>();

  const load = useCallback(() => {
    const controller = new AbortController();
    membershipApi
      .notices(getAccessToken(), controller.signal)
      .then((n) => {
        setError(undefined);
        setNotices(n);
        if (n && n.unread > 0) void membershipApi.markRead(undefined, getAccessToken()).catch(() => undefined);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(authErrorMessage(e));
      });
    return () => controller.abort();
  }, [getAccessToken]);
  useFocusEffect(load);
  useSignalRefresh(
    useCallback((s) => isMembershipSignal(s), []),
    () => void load(),
  );
  return { notices, error };
}
