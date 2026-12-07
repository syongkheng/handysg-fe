import { LIVE_LOCATION, PRIVACY_POLICY, TERMS } from "./content";

describe("the privacy policy", () => {
  it("carries the live location statement, once", () => {
    expect(PRIVACY_POLICY.filter((s) => s === LIVE_LOCATION)).toHaveLength(1);
    expect(LIVE_LOCATION.body).toMatch(/only their latest position, stored encrypted/);
    expect(LIVE_LOCATION.body).toMatch(/don’t keep a history/);
    expect(LIVE_LOCATION.body).toMatch(/background/);
    expect(LIVE_LOCATION.body).toMatch(/OpenStreetMap/);
  });
  it("is dated 7 December 2026, matching the backend's privacy version, and the terms stay on the 6th", () => {
    expect(PRIVACY_POLICY[0].body).toMatch(/dated 7 December 2026/);
    expect(TERMS[0].body).toMatch(/dated 6 December 2026/);
  });
  it("promises no retention period", () => {
    expect(LIVE_LOCATION.body).not.toMatch(/\b(days?|weeks?|months?|years?)\b/);
  });
});
