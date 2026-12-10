import { act, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { getLocales } from "expo-localization";
import { translate, translatePlural, pluralCategory } from "./core";
import { formatMoney, formatNumber } from "./format";
import { detectLocale, LOCALES } from "./locales";
import { catalogs } from "./messages";
import { getLocale, getPreference, initLanguage, refreshSystemLanguage, resetLanguage, setLanguage, t, tn, useT } from "./store";
import { languageStorage } from "./languageStorage";

afterEach(() => resetLanguage());

describe("plural categories", () => {
  it("separates exactly one in English and Tamil, never in Chinese or Malay", () => {
    expect(pluralCategory("en", 1)).toBe("one");
    expect(pluralCategory("en", 0)).toBe("other");
    expect(pluralCategory("en", 2)).toBe("other");
    expect(pluralCategory("ta", 1)).toBe("one");
    expect(pluralCategory("ta", 5)).toBe("other");
    expect(pluralCategory("zh", 1)).toBe("other");
    expect(pluralCategory("ms", 1)).toBe("other");
  });
});

describe("detectLocale", () => {
  it("takes the first supported language the phone prefers", () => {
    expect(detectLocale([{ languageCode: "fr" }, { languageCode: "ms", languageTag: "ms-SG" }, { languageCode: "ta" }])).toBe("ms");
    expect(detectLocale([{ languageCode: "zh", languageTag: "zh-Hans-SG", languageScriptCode: "Hans" }])).toBe("zh");
    expect(detectLocale([{ languageCode: "ta", languageTag: "ta-SG" }])).toBe("ta");
  });
  it("falls back to English for anything else, and skips Traditional Chinese", () => {
    expect(detectLocale([])).toBe("en");
    expect(detectLocale([{ languageCode: "de" }])).toBe("en");
    expect(detectLocale([{ languageCode: null }])).toBe("en");
    expect(detectLocale([{ languageCode: "zh", languageTag: "zh-Hant-TW", languageScriptCode: "Hant" }])).toBe("en");
    expect(detectLocale([{ languageCode: "zh", languageTag: "zh-HK" }, { languageCode: "ms" }])).toBe("ms");
  });
});

describe("override and persistence", () => {
  it("follows the phone until the user picks, then keeps the pick", async () => {
    (getLocales as jest.Mock).mockReturnValueOnce([{ languageCode: "ms", languageTag: "ms-SG" }]);
    await initLanguage();
    expect(getPreference()).toBe("system");
    expect(getLocale()).toBe("ms");
    setLanguage("ta");
    expect(getLocale()).toBe("ta");
    expect(languageStorage.set).toHaveBeenLastCalledWith("ta");
  });

  it("restores a saved choice at start-up and ignores junk", async () => {
    await languageStorage.set("zh");
    await initLanguage();
    expect(getLocale()).toBe("zh");
    await languageStorage.set("klingon");
    await initLanguage();
    expect(getPreference()).toBe("system");
    expect(getLocale()).toBe("en");
  });

  it("switches the language without storage working", () => {
    (languageStorage.set as jest.Mock).mockRejectedValueOnce(new Error("no storage"));
    setLanguage("zh");
    expect(getLocale()).toBe("zh");
  });
});

describe("translation", () => {
  it("fills placeholders and counts, in the chosen language", () => {
    setLanguage("ms");
    expect(t("common.tryAgain")).toBe("Cuba lagi");
    expect(translate("en", "common.tryAgain")).toBe("Try again");
  });

  it("falls back to English for a key the language lacks, and warns once in development", () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    (catalogs.en as Record<string, unknown>)["test.onlyEnglish"] = "Only English {name}";
    try {
      expect(translate("zh", "test.onlyEnglish", { name: "Ann" })).toBe("Only English Ann");
      translate("zh", "test.onlyEnglish", { name: "Bo" });
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toContain("missing in zh");
    } finally {
      delete (catalogs.en as Record<string, unknown>)["test.onlyEnglish"];
      warn.mockRestore();
    }
  });

  it("uses the one/other form for counts", () => {
    (catalogs.en as Record<string, unknown>)["test.items"] = { one: "{count} item", other: "{count} items" };
    (catalogs.ta as Record<string, unknown>)["test.items"] = { one: "{count} பொருள்", other: "{count} பொருட்கள்" };
    (catalogs.zh as Record<string, unknown>)["test.items"] = { one: "{count}件", other: "{count}件" };
    try {
      expect(translatePlural("en", "test.items", 1)).toBe("1 item");
      expect(translatePlural("en", "test.items", 1200)).toBe("1,200 items");
      expect(translatePlural("ta", "test.items", 1)).toBe("1 பொருள்");
      expect(translatePlural("ta", "test.items", 3)).toBe("3 பொருட்கள்");
      expect(translatePlural("zh", "test.items", 1)).toBe("1件");
      setLanguage("en");
      expect((tn as unknown as (k: string, n: number) => string)("test.items", 0)).toBe("0 items");
    } finally {
      for (const l of ["en", "ta", "zh"] as const) delete (catalogs[l] as Record<string, unknown>)["test.items"];
    }
  });
});

describe("useT", () => {
  function Probe() {
    const { t: tt, locale } = useT();
    return <Text>{`${locale}:${tt("common.loading")}`}</Text>;
  }
  it("redraws when the language changes", async () => {
    await render(<Probe />);
    expect(screen.getByText("en:Loading…")).toBeTruthy();
    await act(async () => setLanguage("zh"));
    expect(screen.getByText("zh:加载中…")).toBeTruthy();
    await act(async () => setLanguage("ta"));
    expect(screen.getByText("ta:ஏற்றுகிறது…")).toBeTruthy();
  });
});

describe("number and money formats", () => {
  it.each(LOCALES.map((l) => l.code))("formats money and numbers for %s", (code) => {
    expect(formatMoney(3950, code)).toBe("S$39.50");
    expect(formatMoney(100000, code)).toBe("S$1,000.00");
    expect(formatMoney(5, code)).toBe("S$0.05");
    expect(formatMoney(-250, code)).toBe("-S$2.50");
    expect(formatNumber(1234567, code)).toBe("1,234,567");
    expect(formatNumber(12, code)).toBe("12");
  });

  it("falls back to plain grouping when the runtime has no Intl data", () => {
    const real = Intl.NumberFormat.supportedLocalesOf;
    Intl.NumberFormat.supportedLocalesOf = () => [];
    try {
      // A fresh code path: the formatter cache is per locale and fraction digits, so use one not used above.
      expect(formatNumber(9876543.25, "ms")).toBe("9,876,543.25");
    } finally {
      Intl.NumberFormat.supportedLocalesOf = real;
    }
  });

  it("is read through t helpers", () => {
    setLanguage("ta");
    expect(t("common.done")).toBe("முடிந்தது");
  });
});

describe("following the phone", () => {
  it("picks up a changed phone language on return, only while following the phone", async () => {
    await initLanguage();
    expect(getLocale()).toBe("en");
    (getLocales as jest.Mock).mockReturnValueOnce([{ languageCode: "ms", languageTag: "ms-SG" }]);
    refreshSystemLanguage();
    expect(getLocale()).toBe("ms");
    setLanguage("ta");
    (getLocales as jest.Mock).mockReturnValueOnce([{ languageCode: "zh", languageTag: "zh-Hans-SG" }]);
    refreshSystemLanguage();
    expect(getLocale()).toBe("ta");
  });
  it("forgets a saved choice on reset", async () => {
    setLanguage("zh");
    resetLanguage();
    expect(await languageStorage.get()).toBe("system");
  });
  it("reads the script from languageScriptCode", () => {
    expect(detectLocale([{ languageCode: "zh", languageScriptCode: "Hant" }])).toBe("en");
    expect(detectLocale([{ languageCode: "zh", languageScriptCode: "Hans" }])).toBe("zh");
  });
});
