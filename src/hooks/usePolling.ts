import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";

const isAway = (state: string | null | undefined) => state === "background" || state === "inactive";

/**
 * Runs `run` every `intervalMs` while the screen is in focus and the app is in the foreground, and
 * once straight away on coming back to the app. A run is only scheduled after the last one has
 * finished, so a slow network never piles up requests. No interval: nothing happens.
 */
export function usePolling(run: () => Promise<unknown>, intervalMs: number | undefined) {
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
