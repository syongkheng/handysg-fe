import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { supportApi, type SupportRequest } from "@/api/support";
import { useSessionActions } from "@/auth/SessionProvider";
import { useSignalRefresh } from "@/features/events/EventsContext";
import { isSupportSignal } from "@/features/events/eventStream";
import { supportErrorMessage } from "./supportText";

export type SupportListState = { status: "loading" } | { status: "done"; items: SupportRequest[]; unread: ReadonlySet<string> } | { status: "error"; message: string };

/**
 * My support requests, newest first, with the ids of the ones that have an unread notice (the "New reply" dot).
 * Reloads when the screen comes into focus and on a support signal. A notices failure only means no dots; a failed
 * reload keeps what was shown.
 */
export function useSupportList(): SupportListState & { reload: () => void; refreshError?: string } {
  const { getAccessToken } = useSessionActions();
  const [state, setState] = useState<SupportListState>({ status: "loading" });
  const [refreshError, setRefreshError] = useState<string>();

  const load = useCallback(() => {
    const controller = new AbortController();
    const token = getAccessToken();
    Promise.all([supportApi.list(token, controller.signal), supportApi.notices(token, controller.signal).catch(() => null)])
      .then(([items, notices]) => {
        if (controller.signal.aborted) return;
        const unread = new Set((notices?.items ?? []).filter((n) => !n.read).map((n) => n.requestId));
        setRefreshError(undefined);
        setState({ status: "done", items, unread });
      })
      .catch((e) => {
        if (controller.signal.aborted) return;
        setState((prev) => (prev.status === "done" ? prev : { status: "error", message: supportErrorMessage(e) }));
        setRefreshError(supportErrorMessage(e));
      });
    return () => controller.abort();
  }, [getAccessToken]);

  useFocusEffect(load);
  useSignalRefresh(
    useCallback((s) => isSupportSignal(s), []),
    () => void load(),
  );
  const reload = useCallback(() => {
    setState((prev) => (prev.status === "done" ? prev : { status: "loading" }));
    load();
  }, [load]);
  return { ...state, reload, refreshError: state.status === "done" ? refreshError : undefined };
}
