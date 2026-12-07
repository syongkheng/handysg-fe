import { daysUntil, expiryWords, readExpiryDate } from "./licenceExpiry";

// 6 December 2026, 1am in Singapore (still the 5th in UTC).
const NOW = new Date("2026-12-05T17:00:00Z");
const date = (day: string, month: string, year: string) => readExpiryDate({ day, month, year }, NOW);

describe("readExpiryDate", () => {
  it("takes today (Singapore's) up to ten years ahead", () => {
    expect(date("6", "12", "2026").iso).toBe("2026-12-06");
    expect(date("6", "12", "2036").iso).toBe("2036-12-06");
    expect(date("5", "12", "2026").error).toMatch("has passed");
    expect(date("7", "12", "2036").error).toMatch("more than 10 years");
  });
});

describe("expiryWords", () => {
  const words = (expiresOn: string | null, status: "APPROVED" | "EXPIRED" | "PENDING" = "APPROVED") => expiryWords({ status, expiresOn }, NOW);

  it("says nothing without a date, or before a review", () => {
    expect(words(null)).toBeUndefined();
    expect(words("2027-01-01", "PENDING")).toBeUndefined();
  });

  it("gives just the date while it's far off, and counts down in the last 30 days", () => {
    expect(words("2027-03-05")).toEqual({ label: "Licence valid until", value: "5 Mar 2027", urgent: false });
    expect(daysUntil("2026-12-18", NOW)).toBe(12);
    expect(words("2026-12-18")?.note).toMatch("12 days left after today.");
    expect(words("2026-12-06")?.note).toMatch("Today is its last day.");
  });

  it("says it has expired, whether or not the status has caught up", () => {
    for (const w of [words("2026-12-05"), words("2026-12-05", "EXPIRED")]) {
      expect(w?.label).toBe("Licence was valid until");
      expect(w?.note).toMatch("Apply again");
    }
  });
});
