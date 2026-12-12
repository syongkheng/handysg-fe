import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ApiError } from "@/api/ApiError";
import { supportApi, type SupportThread } from "@/api/support";
import { useSessionActions } from "@/auth/SessionProvider";
import { useSignalRefresh } from "@/features/events/EventsContext";
import { isSupportSignal } from "@/features/events/eventStream";
import { supportErrorMessage } from "./supportText";

export type SupportThreadState = { status: "loading" } | { status: "missing" } | { status: "done"; thread: SupportThread } | { status: "error"; message: string };

/**
 * One of my requests. Opening it marks its unread notices read (the reply has been seen). Reloads on focus and when a
 * support signal names this request. `replace` takes the server's answer to a send or close.
 */
export function useSupportThread(id: string): { state: SupportThreadState; reload: () => void; replace: (t: SupportThread) => void; refreshError?: string } {
  const { getAccessToken } = useSessionActions();
  const [state, setState] = useState<SupportThreadState>({ status: "loading" });
  const [refreshError, setRefreshError] = useState<string>();

  const markSeen = useCallback(
    (signal?: AbortSignal) => {
      const token = getAccessToken();
      supportApi
        .notices(token, signal)
        .then((n) => {
          const ids = (n?.items ?? []).filter((x) => x.requestId === id && !x.read).map((x) => x.id);
          if (ids.length > 0) return supportApi.markRead(ids, token);
        })
        .catch(() => undefined);
    },
    [getAccessToken, id],
  );

  const load = useCallback(() => {
    const controller = new AbortController();
    supportApi
      .get(id, getAccessToken(), controller.signal)
      .then((thread) => {
        if (controller.signal.aborted) return;
        setRefreshError(undefined);
        setState({ status: "done", thread });
        markSeen(controller.signal);
      })
      .catch((e) => {
        if (controller.signal.aborted) return;
        if (e instanceof ApiError && e.httpStatus === 404) return setState({ status: "missing" });
        setState((prev) => (prev.status === "done" ? prev : { status: "error", message: supportErrorMessage(e) }));
        setRefreshError(supportErrorMessage(e));
      });
    return () => controller.abort();
  }, [id, getAccessToken, markSeen]);

  useFocusEffect(load);
  useSignalRefresh(
    useCallback((s) => isSupportSignal(s) && s.requestId === id, [id]),
    () => void load(),
  );
  const reload = useCallback(() => {
    setState((prev) => (prev.status === "done" ? prev : { status: "loading" }));
    load();
  }, [load]);
  const replace = useCallback((thread: SupportThread) => setState({ status: "done", thread }), []);
  return { state, reload, replace, refreshError: state.status === "done" ? refreshError : undefined };
}
