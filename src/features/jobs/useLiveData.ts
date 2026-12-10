import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { ApiError } from "@/api/ApiError";
import { loadedJustNow, useOnEventsConnected, useSignalRefresh } from "@/features/events/EventsContext";
import type { EventSignal } from "@/features/events/eventStream";
import { usePolling } from "@/hooks/usePolling";

export type LiveState<T> =
  | { status: "loading" }
  /** `stale`: the last refresh failed, so this is what was loaded before. */
  | { status: "done"; data: T; stale: boolean }
  | { status: "error"; error: unknown };

/** How often a job page or the Work tab asks again, and the customer's job lists. */
export const JOB_POLL_MS = 10_000;
export const LIST_POLL_MS = 20_000;

/** The answers that mean "you can't see this (any more)": what was shown before must go. */
const isGone = (e: unknown) => e instanceof ApiError && (e.httpStatus === 400 || e.httpStatus === 403 || e.httpStatus === 404);

/**
 * Data a screen shows and keeps up to date: loaded when the screen comes into focus, replaced by
 * the answers of the user's own actions (`apply`). A refresh that fails keeps the last data, and an
 * answer to an older request never replaces a newer one, so a slow refresh can't undo an action.
 * `load` must be stable (useCallback): a new one is a new thing to show. `pollEvery` says how often
 * to ask again while the screen is open, given what's shown; undefined once nothing more will change.
 * `signals` asks again as soon as the live stream says something happened ("any", or one job's id)
 * and after each reconnect; `steady` keeps the poll rate while the stream is connected (see usePolling).
 */
export function useLiveData<T>(
  load: (signal: AbortSignal) => Promise<T>,
  pollEvery?: (data: T) => number | undefined,
  options: { signals?: "any" | string; steady?: boolean } = {},
) {
  const { signals, steady } = options;
  const [held, setHeld] = useState<{ source: typeof load; state: LiveState<T> }>();
  const issued = useRef(0);
  const settled = useRef(0);
  const focus = useRef<AbortController | null>(null);
  const loadedAt = useRef(0);

  const refresh = useCallback(async () => {
    const signal = focus.current?.signal;
    if (!signal || signal.aborted) return;
    const order = ++issued.current;
    const outdated = () => signal.aborted || order < settled.current;
    try {
      const data = await load(signal);
      if (outdated()) return;
      settled.current = order;
      loadedAt.current = Date.now();
      setHeld({ source: load, state: { status: "done", data, stale: false } });
    } catch (error) {
      if (outdated()) return;
      settled.current = order;
      setHeld((was) =>
        was?.source === load && was.state.status === "done" && !isGone(error)
          ? { source: load, state: { ...was.state, stale: true } }
          : { source: load, state: { status: "error", error } },
      );
    }
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      focus.current = controller;
      void refresh();
      return () => controller.abort();
    }, [refresh]),
  );

  const apply = useCallback(
    (data: T) => {
      settled.current = ++issued.current;
      setHeld({ source: load, state: { status: "done", data, stale: false } });
    },
    [load],
  );

  const reload = useCallback(() => {
    setHeld(undefined);
    void refresh();
  }, [refresh]);

  const state: LiveState<T> = held?.source === load ? held.state : { status: "loading" };
  usePolling(refresh, state.status === "done" ? pollEvery?.(state.data) : undefined, { steady });
  // A burst of signals is one refresh; the first load of a screen that is still fresh isn't repeated when the stream connects.
  const wanted = useCallback((s: EventSignal) => !!signals && (signals === "any" || ("jobId" in s && signals === s.jobId)), [signals]);
  useSignalRefresh(wanted, () => void refresh());
  useOnEventsConnected(() => {
    if (signals && !loadedJustNow(loadedAt.current)) void refresh();
  });

  return { state, refresh, reload, apply, loadedAt };
}
