import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { favouritesApi, type Favourite } from "@/api/favourites";
import { useSession, useSessionActions } from "@/auth/SessionProvider";
import { authErrorMessage } from "@/features/auth/authErrors";

/** `items` is null when the server has favourites off (or is older). */
export type FavouritesState = { status: "loading" } | { status: "done"; items: Favourite[] | null } | { status: "error"; message: string };

/**
 * The signed-in customer's favourites. Reloads when the screen comes into focus (a handyman saved on a job page shows up on
 * return). Guests make no request. `quiet` keeps the last answer while reloading and never shows an error: for the Profile row,
 * which only needs to know whether favourites exist.
 */
export function useFavourites(options: { quiet?: boolean } = {}): FavouritesState & { reload: () => void; replace: (items: Favourite[]) => void } {
  const signedIn = useSession().status === "signedIn";
  const { getAccessToken } = useSessionActions();
  const quiet = options.quiet === true;
  const [state, setState] = useState<FavouritesState>({ status: "loading" });

  const load = useCallback(() => {
    if (!signedIn) return;
    const controller = new AbortController();
    favouritesApi
      .list(getAccessToken(), controller.signal)
      .then((items) => setState({ status: "done", items }))
      .catch((e) => {
        if (controller.signal.aborted) return;
        // Not knowing is the same as off for the Profile row.
        setState(quiet ? { status: "done", items: null } : { status: "error", message: authErrorMessage(e) });
      });
    return () => controller.abort();
  }, [signedIn, getAccessToken, quiet]);

  useFocusEffect(load);

  const reload = useCallback(() => {
    setState({ status: "loading" });
    load();
  }, [load]);
  const replace = useCallback((items: Favourite[]) => setState({ status: "done", items }), []);

  if (!signedIn) return { status: "done", items: null, reload, replace };
  return { ...state, reload, replace };
}
