import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";
import { LIVE_POLL_SLOWDOWN, useEventsConnected } from "@/features/events/EventsContext";

const isAway = (state: string | null | undefined) => state === "background" || state === "inactive";

/**
 * Runs `run` every `intervalMs` while the screen is in focus and the app is in the foreground, and
 * once straight away on coming back to the app. A run is only scheduled after the last one has
 * finished, so a slow network never piles up requests. No interval: nothing happens. While the
 * live stream is connected the interval is stretched (LIVE_POLL_SLOWDOWN times): the stream tells
 * us what changed, and the poll is only a safety net. `steady` keeps the interval whatever the
 * stream does, for what no signal covers (new open jobs, the live location).
 */
export function usePolling(run: () => Promise<unknown>, baseIntervalMs: number | undefined, { steady = false }: { steady?: boolean } = {}) {
  const live = useEventsConnected();
  const intervalMs = baseIntervalMs && live && !steady ? baseIntervalMs * LIVE_POLL_SLOWDOWN : baseIntervalMs;
  const latest = useRef(run);
  useEffect(() => {
    latest.current = run;
  }, [run]);

  useFocusEffect(
    useCallback(() => {
      if (!intervalMs) return;
      let timer: ReturnType<typeof setTimeout> | undefined;
      let away = isAway(AppState.currentState);
      let running = false;
      let stopped = false;
      const schedule = () => {
        clearTimeout(timer);
        if (!stopped && !away) timer = setTimeout(tick, intervalMs);
      };
      async function tick() {
        if (running || stopped || away) return;
        running = true;
        try {
          await latest.current();
        } finally {
          running = false;
          schedule();
        }
      }
      const subscription = AppState.addEventListener("change", (next) => {
        const was = away;
        away = isAway(next);
        if (away) clearTimeout(timer);
        else if (was) {
          clearTimeout(timer);
          void tick();
        }
      });
      schedule();
      return () => {
        stopped = true;
        clearTimeout(timer);
        subscription.remove();
      };
    }, [intervalMs]),
  );
}
