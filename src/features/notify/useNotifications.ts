import { useCallback } from "react";
import { notificationsApi, type Notifications } from "@/api/notifications";
import { useSession, useSessionActions } from "@/auth/SessionProvider";
import { LIST_POLL_MS, useLiveData } from "@/features/jobs/useLiveData";

const NONE: Notifications = { unread: 0, items: [] };

/** My notices, kept up to date while the screen is open. Guests get none, without a request. */
export function useNotifications() {
  const session = useSession();
  const { getAccessToken } = useSessionActions();
  const userId = session.status === "signedIn" ? session.user.publicId : undefined;
  const load = useCallback((signal: AbortSignal) => (userId ? notificationsApi.list(getAccessToken(), signal) : Promise.resolve(NONE)), [userId, getAccessToken]);
  return useLiveData(load, () => (userId ? LIST_POLL_MS : undefined), { signals: "any" });
}
