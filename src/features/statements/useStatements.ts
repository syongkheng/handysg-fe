import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { statementsApi, type Statement, type StatementSide } from "@/api/statements";
import { useSession, useSessionActions } from "@/auth/SessionProvider";
import { statementErrorMessage } from "./statementText";

/** `items` is null when the server has statements off (or is older). */
export type StatementsState = { status: "loading" } | { status: "done"; items: Statement[] | null; next: string | null } | { status: "error"; message: string };

/** The last first page for one account and side, in memory only, so a row or link doesn't pop in on every focus. Dropped on sign-out and for any other account. */
const cache: { value?: { userId: string; side: StatementSide; items: Statement[] | null; next: string | null } } = {};
export const forgetStatements = () => {
  cache.value = undefined;
};
const knownFor = (userId: string | undefined, side: StatementSide) => (userId && cache.value?.userId === userId && cache.value.side === side ? cache.value : undefined);

/**
 * The signed-in person's job statements, newest first, a page at a time (`more` adds the next page). Reloads when the
 * screen comes into focus. Guests make no request. `quiet` (Profile's row, Wallet's row, the job page's link) never
 * shows an error, and with nothing loaded yet treats a failure as "off". A failed reload keeps what was loaded.
 */
export function useStatements(side: StatementSide, options: { quiet?: boolean } = {}): StatementsState & { reload: () => void; more: () => void; loadingMore: boolean; moreError?: string; refreshError?: string } {
  const session = useSession();
  const userId = session.status === "signedIn" ? session.user.publicId : undefined;
  const { getAccessToken } = useSessionActions();
  const quiet = options.quiet === true;
  const [mine, setMine] = useState<{ userId?: string; side: StatementSide; state: StatementsState }>({ userId, side, state: { status: "loading" } });
  const [refreshError, setRefreshError] = useState<string>();
  const [moreError, setMoreError] = useState<string>();
  const [loadingMore, setLoadingMore] = useState(false);
  const moreRef = useRef(false);

  const state: StatementsState = useMemo(() => {
    const known = knownFor(userId, side);
    return mine.userId === userId && mine.side === side ? mine.state : known ? { status: "done", items: known.items, next: known.next } : { status: "loading" };
  }, [mine, userId, side]);

  useEffect(() => {
    if (!userId) forgetStatements();
  }, [userId]);

  const set = useCallback(
    (next: StatementsState | ((prev: StatementsState) => StatementsState)) =>
      setMine((m) => {
        const k = knownFor(userId, side);
        const prev = m.userId === userId && m.side === side ? m.state : k ? ({ status: "done", items: k.items, next: k.next } as StatementsState) : ({ status: "loading" } as StatementsState);
        return { userId, side, state: typeof next === "function" ? next(prev) : next };
      }),
    [userId, side],
  );

  const load = useCallback(() => {
    if (!userId) return;
    const controller = new AbortController();
    statementsApi
      .list(side, getAccessToken(), null, controller.signal)
      .then((page) => {
        cache.value = { userId, side, items: page ? page.items : null, next: page ? page.next : null };
        setRefreshError(undefined);
        set({ status: "done", items: page ? page.items : null, next: page ? page.next : null });
      })
      .catch((e) => {
        if (controller.signal.aborted) return;
        set((prev) => {
          if (prev.status === "done") return prev;
          return quiet ? { status: "done", items: null, next: null } : { status: "error", message: statementErrorMessage(e) };
        });
        if (!quiet) setRefreshError(statementErrorMessage(e));
      });
    return () => controller.abort();
  }, [userId, side, getAccessToken, quiet, set]);

  useFocusEffect(load);

  const reload = useCallback(() => {
    set((prev) => (prev.status === "done" ? prev : { status: "loading" }));
    load();
  }, [load, set]);

  const more = useCallback(() => {
    if (moreRef.current || state.status !== "done" || !state.next || !state.items) return;
    const { items, next } = state;
    moreRef.current = true;
    setLoadingMore(true);
    setMoreError(undefined);
    statementsApi
      .list(side, getAccessToken(), next)
      .then((page) => {
        if (!page) return;
        const seen = new Set(items.map((i) => i.jobId));
        set({ status: "done", items: [...items, ...page.items.filter((i) => !seen.has(i.jobId))], next: page.next });
      })
      .catch((e) => setMoreError(statementErrorMessage(e)))
      .finally(() => {
        moreRef.current = false;
        setLoadingMore(false);
      });
  }, [state, side, getAccessToken, set]);

  if (!userId) return { status: "done", items: null, next: null, reload, more, loadingMore };
  return { ...state, reload, more, loadingMore, moreError, refreshError: state.status === "done" ? refreshError : undefined };
}

/** Whether statements exist for this person (the server answered the list). Used by rows and links; nothing is shown until it is true. */
export function useStatementsOn(side: StatementSide): boolean {
  const s = useStatements(side, { quiet: true });
  return s.status === "done" && s.items !== null;
}
