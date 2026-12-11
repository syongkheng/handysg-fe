import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { favouritesApi, type Favourite } from "@/api/favourites";
import { useSession, useSessionActions } from "@/auth/SessionProvider";
import { authErrorMessage } from "@/features/auth/authErrors";

/** `items` is null when the server has favourites off (or is older). */
export type FavouritesState = { status: "loading" } | { status: "done"; items: Favourite[] | null } | { status: "error"; message: string };

/** The last answer for one account, in memory only, so Profile's row doesn't pop in on every focus. Dropped on sign-out and for any other account. */
let known: { userId: string; items: Favourite[] | null } | undefined;
export const forgetFavourites = () => {
  known = undefined;
};

/**
 * The signed-in customer's favourites. Reloads when the screen comes into focus (a handyman saved on a job page shows up on
 * return). Guests make no request. A failed reload never throws away what was already loaded: `refreshError` says it failed
 * while the list stays. `quiet` (Profile's row) never shows an error, and with nothing loaded yet treats a failure as "off".
 */
export function useFavourites(options: { quiet?: boolean } = {}): FavouritesState & { reload: () => void; replace: (items: Favourite[]) => void; refreshError?: string } {
  const session = useSession();
  const userId = session.status === "signedIn" ? session.user.publicId : undefined;
  const { getAccessToken } = useSessionActions();
  const quiet = options.quiet === true;
  const [mine, setMine] = useState<{ userId?: string; state: FavouritesState }>({ userId, state: { status: "loading" } });
  const [refreshError, setRefreshError] = useState<string>();

  // Never carry one account's answer to another.
  if (!userId) known = undefined;
  else if (known && known.userId !== userId) known = undefined;
  const state: FavouritesState = mine.userId === userId ? mine.state : known ? { status: "done", items: known.items } : { status: "loading" };

  useEffect(() => {
    if (!userId) {
      known = undefined;
      setRefreshError(undefined);
    }
  }, [userId]);

  const set = useCallback(
    (next: FavouritesState | ((prev: FavouritesState) => FavouritesState)) =>
      setMine((m) => {
        const prev = m.userId === userId ? m.state : known ? ({ status: "done", items: known.items } as FavouritesState) : ({ status: "loading" } as FavouritesState);
        return { userId, state: typeof next === "function" ? next(prev) : next };
      }),
    [userId],
  );

  const load = useCallback(() => {
    if (!userId) return;
    const controller = new AbortController();
    favouritesApi
      .list(getAccessToken(), controller.signal)
      .then((items) => {
        known = { userId, items };
        setRefreshError(undefined);
        set({ status: "done", items });
      })
      .catch((e) => {
        if (controller.signal.aborted) return;
        set((prev) => {
          if (prev.status === "done") return prev; // keep what we had
          return quiet ? { status: "done", items: null } : { status: "error", message: authErrorMessage(e) };
        });
        if (!quiet) setRefreshError(authErrorMessage(e));
      });
    return () => controller.abort();
  }, [userId, getAccessToken, quiet, set]);

  useFocusEffect(load);

  const reload = useCallback(() => {
    set((prev) => (prev.status === "done" ? prev : { status: "loading" }));
    load();
  }, [load, set]);
  const replace = useCallback(
    (items: Favourite[]) => {
      if (userId) known = { userId, items };
      set({ status: "done", items });
    },
    [set, userId],
  );

  if (!userId) return { status: "done", items: null, reload, replace };
  return { ...state, reload, replace, refreshError: state.status === "done" ? refreshError : undefined };
}
