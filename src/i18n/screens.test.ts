import { bannerFor } from "@/features/events/bannerCopy";
import { dayLabel, formatDate, formatPostedAt } from "@/features/jobs/jobFormat";
import { licenceNoticeTitle, notificationTitle } from "@/features/notify/wording";
import { resetLanguage, setLanguage } from "./store";

afterEach(() => resetLanguage());

const NOW = new Date("2030-01-05T04:00:00Z");

describe("dates follow the language", () => {
  it("writes the same day with that language's month and weekday", () => {
    const expected = { en: "Tue 8 Jan", zh: "1月8日 周二", ms: "Sel 8 Jan", ta: "செவ். 8 ஜன." } as const;
    for (const l of ["en", "zh", "ms", "ta"] as const) {
      setLanguage(l);
      expect(dayLabel("2030-01-08", NOW)).toBe(expected[l]);
    }
  });
  it("writes the posted time in each language's clock", () => {
    const at = (iso: string) => formatPostedAt(iso);
    setLanguage("en");
    expect(at("2026-11-22T11:48:00+08:00")).toBe("22 Nov 2026, 11:48am");
    setLanguage("zh");
    expect(at("2026-11-22T11:48:00+08:00")).toBe("2026年11月22日 上午11:48");
    expect(at("2026-11-22T12:05:00+08:00")).toBe("2026年11月22日 中午12:05");
    expect(at("2026-11-22T00:05:00+08:00")).toBe("2026年11月22日 凌晨12:05");
    expect(at("2026-11-22T15:30:00+08:00")).toBe("2026年11月22日 下午3:30");
    setLanguage("ms");
    expect(at("2026-11-22T11:48:00+08:00")).toBe("22 Nov 2026, 11:48 pagi");
    expect(at("2026-11-22T12:05:00+08:00")).toBe("22 Nov 2026, 12:05 tengah hari");
    expect(at("2026-11-22T00:05:00+08:00")).toBe("22 Nov 2026, 12:05 tengah malam");
    expect(at("2026-11-22T15:30:00+08:00")).toBe("22 Nov 2026, 3:30 petang");
    setLanguage("en");
    expect(at("2026-11-22T12:05:00+08:00")).toBe("22 Nov 2026, 12:05pm");
    expect(at("2026-11-22T00:05:00+08:00")).toBe("22 Nov 2026, 12:05am");
  });
  it("writes a date in each language", () => {
    setLanguage("zh");
    expect(formatDate("2026-11-22T11:48:00+08:00")).toBe("2026年11月22日");
  });
});

describe("notices and banners follow the language", () => {
  const n = { type: "QUOTE_SENT" as const, side: "CUSTOMER" as const, by: "HANDYMAN" as const, reasonCode: null, trade: "PLUMBER" as const };
  it("is English by default and differs in each other language", () => {
    const en = notificationTitle(n);
    expect(en).toBe("Your plumber sent a quote");
    const quoteSent = { zh: "您的水喉师傅发来了报价", ms: "Tukang paip anda menghantar sebut harga", ta: "உங்கள் குழாய் பழுதுபார்ப்பவர் விலைப்புள்ளி அனுப்பினார்" } as const;
    const banner = { zh: "有报价待确认", ms: "Sebut harga untuk diluluskan", ta: "அங்கீகரிக்க விலைப்புள்ளி" } as const;
    const licence = { zh: "您的水喉师傅执照已获批准", ms: "Lesen tukang paip anda telah diluluskan", ta: "உங்கள் குழாய் பழுதுபார்ப்பவர் உரிமம் அங்கீகரிக்கப்பட்டது" } as const;
    for (const l of ["zh", "ms", "ta"] as const) {
      setLanguage(l);
      expect(notificationTitle(n).toLowerCase()).toBe(quoteSent[l].toLowerCase());
      expect(bannerFor({ kind: "QUOTE_SENT", trade: "PLUMBER", side: "CUSTOMER", by: "HANDYMAN" })?.title).toBe(banner[l]);
      expect(licenceNoticeTitle("APPROVED", "PLUMBER")).toBe(licence[l]);
    }
  });
});

describe("English-forced helpers", () => {
  it("keep unconverted screens fully English in another language", () => {
    const { setLanguage } = require("./index");
    const { tradeName } = require("@/features/jobs/jobFormat.en");
    const live = require("@/features/jobs/jobFormat");
    setLanguage("zh");
    expect(tradeName("PLUMBER")).toBe("Plumber");
    expect(live.tradeName("PLUMBER")).not.toBe("Plumber");
    setLanguage("en");
  });
});
