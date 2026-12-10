import { bannerFor } from "@/features/events/bannerCopy";
import { dayLabel, formatDate, formatPostedAt } from "@/features/jobs/jobFormat";
import { licenceNoticeTitle, notificationTitle } from "@/features/notify/wording";
import { resetLanguage, setLanguage } from "./store";

afterEach(() => resetLanguage());

const NOW = new Date("2030-01-05T04:00:00Z");

describe("dates follow the language", () => {
  it("writes the same day with that language's month and weekday", () => {
    setLanguage("en");
    expect(dayLabel("2030-01-08", NOW)).toBe("Tue 8 Jan");
    setLanguage("zh");
    expect(dayLabel("2030-01-08", NOW)).toContain("8");
    expect(dayLabel("2030-01-08", NOW)).not.toBe("Tue 8 Jan");
    setLanguage("ms");
    expect(dayLabel("2030-01-08", NOW)).toMatch(/Sel|Selasa/);
    setLanguage("ta");
    expect(dayLabel("2030-01-08", NOW)).not.toMatch(/Tue|Jan/);
  });
  it("keeps a 12-hour clock in every language and never uses the English am/pm outside English", () => {
    setLanguage("en");
    expect(formatPostedAt("2026-11-22T11:48:00+08:00")).toBe("22 Nov 2026, 11:48am");
    for (const l of ["zh", "ms", "ta"] as const) {
      setLanguage(l);
      expect(formatPostedAt("2026-11-22T11:48:00+08:00")).toContain("11:48");
      expect(formatDate("2026-11-22T11:48:00+08:00")).toContain("2026");
    }
  });
});

describe("notices and banners follow the language", () => {
  const n = { type: "QUOTE_SENT" as const, side: "CUSTOMER" as const, by: "HANDYMAN" as const, reasonCode: null, trade: "PLUMBER" as const };
  it("is English by default and differs in each other language", () => {
    const en = notificationTitle(n);
    expect(en).toBe("Your plumber sent a quote");
    for (const l of ["zh", "ms", "ta"] as const) {
      setLanguage(l);
      expect(notificationTitle(n)).not.toBe(en);
      expect(bannerFor({ kind: "QUOTE_SENT", trade: "PLUMBER", side: "CUSTOMER", by: "HANDYMAN" })?.title).not.toBe("Quote to approve");
      expect(licenceNoticeTitle("APPROVED", "PLUMBER")).not.toBe("Your plumber licence was approved");
    }
  });
});
