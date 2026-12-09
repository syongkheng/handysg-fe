import { useSyncExternalStore } from "react";
import { AccessibilityInfo } from "react-native";

/**
 * Whether the person asked their phone (or browser) to cut down on motion. One shared listener, so
 * any number of components can ask. With it on there are no slides, pulses, shakes or press scaling:
 * things change at once, or fade.
 */
let reduced = false;
let started = false;
const listeners = new Set<() => void>();

function set(value: boolean) {
  if (value === reduced) return;
  reduced = value;
  listeners.forEach((l) => l());
}

function start() {
  if (started) return;
  started = true;
  AccessibilityInfo.isReduceMotionEnabled()
    .then(set)
    .catch(() => undefined);
  AccessibilityInfo.addEventListener("reduceMotionChanged", set);
}

function subscribe(listener: () => void) {
  start();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => reduced,
    () => false,
  );
}

/** Tests: forget what was learned, so the next component asks again. */
export function resetReducedMotionForTests() {
  reduced = false;
  started = false;
  listeners.clear();
}
