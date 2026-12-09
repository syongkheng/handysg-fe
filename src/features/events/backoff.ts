/** Seconds between reconnect attempts: 1, 2, 5, then 15 for good. */
const STEPS_MS = [1_000, 2_000, 5_000, 15_000];

/** How long to wait before attempt number `attempt` (0 is the first retry), with up to 25% jitter so phones don't all return at once. */
export function reconnectDelay(
  attempt: number,
  random: () => number = Math.random,
): number {
  const base = STEPS_MS[Math.min(attempt, STEPS_MS.length - 1)];
  return Math.round(base * (1 + random() * 0.25));
}
