import { reconnectDelay } from "./backoff";

describe("reconnect delay", () => {
  it("goes 1s, 2s, 5s, then 15s for good", () => {
    expect([0, 1, 2, 3, 4, 10].map((n) => reconnectDelay(n, () => 0))).toEqual([
      1_000, 2_000, 5_000, 15_000, 15_000, 15_000,
    ]);
  });
  it("adds up to a quarter of jitter", () => {
    expect(reconnectDelay(0, () => 1)).toBe(1_250);
    expect(reconnectDelay(3, () => 0.5)).toBe(16_875);
  });
});
