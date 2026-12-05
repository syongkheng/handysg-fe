import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { handymanApi, type HandymanApplication } from "@/api/handyman";
import { useSession, useSessionActions } from "@/auth/SessionProvider";
import { authErrorMessage } from "@/features/auth/authErrors";

export type HandymanApplicationsState =
  | { status: "loading" }
  | { status: "done"; applications: HandymanApplication[] }
  | { status: "error"; message: string };

/**
 * The last known applications of each user, shared by every screen that shows them, so Profile is up
 * to date the moment the application page closes. Keyed by user, so one account never sees another's.
 * `order` is when the request behind the value started: a slow, older answer never replaces a newer one.
 */
interface Entry {
  order: number;
  /** Undefined after reload() has thrown the value away. */
  applications: HandymanApplication[] | undefined;
}
const cache = new Map<string, Entry>();
const listeners = new Set<() => void>();
let lastOrder = 0;

function emit() {
  listeners.forEach((l) => l());
}

function write(userId: string, order: number, applications: Entry["applications"]) {
  if ((cache.get(userId)?.order ?? 0) > order) return;
  cache.set(userId, { order, applications });
  emit();
}

/** Forgets every cached application (on sign-out, and between tests). */
export function clearHandymanCache() {
  if (cache.size === 0) return;
  cache.clear();
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * The signed-in customer's handyman applications, one per trade. Refreshes whenever the screen comes into focus;
 * meanwhile (and if that refresh fails) the last known answer stays, so nothing on screen, such as a
 * half-filled form, is thrown away. Guests and other account types make no request and stay "loading".
 */
export function useHandymanApplications(): HandymanApplicationsState & {
  /** Throws away the last known answer and asks again ("Try again", or when it's known to be wrong). */
  reload: () => void;
  /** Records an application the server has just returned, in place of that trade's earlier one. */
  save: (application: HandymanApplication) => void;
} {
  const session = useSession();
  const { getAccessToken } = useSessionActions();
  const userId = session.status === "signedIn" && session.user.type === "CUSTOMER" ? session.user.publicId : undefined;
  const entry = useSyncExternalStore(subscribe, () => (userId ? cache.get(userId) : undefined));
  const [failure, setFailure] = useState<{ userId: string; message: string }>();

  const guest = session.status === "guest";
  useEffect(() => {
    if (guest) clearHandymanCache();
  }, [guest]);

  const load = useCallback(() => {
    if (!userId) return;
    const order = ++lastOrder;
    const controller = new AbortController();
    // Something newer (a later answer, a save or a reload) has replaced what this request asked for.
    const outdated = () => (cache.get(userId)?.order ?? 0) > order;
    handymanApi
      .applications(getAccessToken(), controller.signal)
      .then((applications) => {
        // Not even to clear a failure: a failed reload must keep its "Try again".
        if (outdated()) return;
        setFailure(undefined);
        write(userId, order, applications);
      })
      .catch((e) => {
        if (!controller.signal.aborted && !outdated()) setFailure({ userId, message: authErrorMessage(e) });
      });
    return () => controller.abort();
  }, [userId, getAccessToken]);

  useFocusEffect(load);

  /** Who this instance is showing now; nobody once it's gone. */
  const showing = useRef(userId);
  useEffect(() => {
    showing.current = userId;
    return () => {
      showing.current = undefined;
    };
  }, [userId]);

  const reload = useCallback(() => {
    // Never for a screen that has gone (a late 409, say): the access token may be another account's
    // by now, and its applications would be cached as this one's.
    if (!userId || showing.current !== userId) return;
    setFailure(undefined);
    write(userId, ++lastOrder, undefined);
    load();
  }, [userId, load]);

  const save = useCallback(
    (application: HandymanApplication) => {
      if (!userId) return;
      const known = cache.get(userId)?.applications;
      if (known) write(userId, ++lastOrder, [...known.filter((a) => a.trade !== application.trade), application]);
      // One application isn't the whole list, so ask for it.
      else reload();
    },
    [userId, reload],
  );

  if (entry?.applications) return { status: "done", applications: entry.applications, reload, save };
  if (failure && failure.userId === userId) return { status: "error", message: failure.message, reload, save };
  return { status: "loading", reload, save };
}
