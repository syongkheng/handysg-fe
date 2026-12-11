import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { membershipApi, type Membership } from "@/api/membership";
import { useSession, useSessionActions } from "@/auth/SessionProvider";
import { authErrorMessage } from "@/features/auth/authErrors";
import { useSignalRefresh } from "@/features/events/EventsContext";
import { isMembershipSignal } from "@/features/events/eventStream";

/** `membership` is null when the server has membership off (or is older). */
export type MembershipState = { status: "loading" } | { status: "done"; membership: Membership | null } | { status: "error"; message: string };

/** The last answer for one account, in memory only, so a card doesn't pop in on every focus. Dropped on sign-out and for any other account. */
const cache: { value?: { userId: string; membership: Membership | null } } = {};
export const forgetMembership = () => {
  cache.value = undefined;
};
const knownFor = (userId: string | undefined) => (userId && cache.value?.userId === userId ? cache.value : undefined);

/**
 * The signed-in person's membership tiers. Reloads on focus and when the live stream says a tier changed. Guests make no
 * request. A failed reload never throws away what was already loaded. `quiet` (the cards) never shows an error: with
 * nothing loaded yet, a failure is treated as "off", so the card simply isn't there.
 */
export function useMembership(options: { quiet?: boolean } = {}): MembershipState & { reload: () => void } {
  const session = useSession();
  const userId = session.status === "signedIn" ? session.user.publicId : undefined;
  const { getAccessToken } = useSessionActions();
  const quiet = options.quiet === true;
  const [mine, setMine] = useState<{ userId?: string; state: MembershipState }>({ userId, state: { status: "loading" } });

  const known = knownFor(userId);
  const state: MembershipState = mine.userId === userId ? mine.state : known ? { status: "done", membership: known.membership } : { status: "loading" };

  useEffect(() => {
    if (!userId) forgetMembership();
  }, [userId]);

  const set = useCallback(
    (next: MembershipState | ((prev: MembershipState) => MembershipState)) =>
      setMine((m) => {
        const k = knownFor(userId);
        const prev = m.userId === userId ? m.state : k ? ({ status: "done", membership: k.membership } as MembershipState) : ({ status: "loading" } as MembershipState);
        return { userId, state: typeof next === "function" ? next(prev) : next };
      }),
    [userId],
  );

  const load = useCallback(() => {
    if (!userId) return;
    const controller = new AbortController();
    membershipApi
      .get(getAccessToken(), controller.signal)
      .then((membership) => {
        cache.value = { userId, membership };
        set({ status: "done", membership });
      })
      .catch((e) => {
        if (controller.signal.aborted) return;
        set((prev) => (prev.status === "done" ? prev : quiet ? { status: "done", membership: null } : { status: "error", message: authErrorMessage(e) }));
      });
    return () => controller.abort();
  }, [userId, getAccessToken, quiet, set]);

  useFocusEffect(load);
  useSignalRefresh(
    useCallback((s) => !!userId && isMembershipSignal(s), [userId]),
    () => void load(),
  );

  const reload = useCallback(() => {
    set((prev) => (prev.status === "done" ? prev : { status: "loading" }));
    load();
  }, [load, set]);

  if (!userId) return { status: "done", membership: null, reload };
  return { ...state, reload };
}
