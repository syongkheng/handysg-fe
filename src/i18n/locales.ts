/**
 * The languages the app can be shown in. English is the source of truth: every other catalog is checked
 * against it (see `catalog.test.ts`). `reviewed: false` means the translation is a machine-assisted DRAFT that
 * no native speaker has checked yet; the Language page says so. Flip it to true only after the review in
 * docs/i18n.md is done for that language.
 */
export const LOCALES = [
  { code: "en", nativeName: "English", intl: "en-SG", reviewed: true, lineHeightScale: 1 },
  { code: "zh", nativeName: "中文", intl: "zh-Hans-SG", reviewed: false, lineHeightScale: 1.1 },
  { code: "ms", nativeName: "Bahasa Melayu", intl: "ms-SG", reviewed: false, lineHeightScale: 1 },
  // Tamil script is tall: it gets extra line height so lines are not clipped (see the design system README, Language).
  { code: "ta", nativeName: "தமிழ்", intl: "ta-SG", reviewed: false, lineHeightScale: 1.3 },
] as const;

export type LocaleCode = (typeof LOCALES)[number]["code"];
export type LocaleInfo = (typeof LOCALES)[number];

/** What the user picks: a language, or "system" to follow the phone. */
export type LanguagePreference = LocaleCode | "system";

export const DEFAULT_LOCALE: LocaleCode = "en";

export const localeInfo = (code: LocaleCode): LocaleInfo => LOCALES.find((l) => l.code === code) ?? LOCALES[0];

export const isLocaleCode = (v: unknown): v is LocaleCode => LOCALES.some((l) => l.code === v);
export const isLanguagePreference = (v: unknown): v is LanguagePreference => v === "system" || isLocaleCode(v);

/** The device's preferred languages, as expo-localization reports them (only the fields we read). */
export interface DeviceLocale {
  languageCode: string | null;
  languageTag?: string;
  /** expo-localization 58 names the script `languageScriptCode` ("Hans", "Hant"). */
  languageScriptCode?: string | null;
}

/**
 * The first of the device's preferred languages the app has, else English. Traditional Chinese
 * (script Hant) is skipped: only Simplified exists, and English is the safer fallback for those readers.
 */
export function detectLocale(device: readonly DeviceLocale[]): LocaleCode {
  for (const d of device) {
    const code = d.languageCode?.toLowerCase();
    if (!code || !isLocaleCode(code)) continue;
    const hant = d.languageScriptCode === "Hant" || /-Hant\b|-(TW|HK|MO)\b/i.test(d.languageTag ?? "");
    if (code === "zh" && hant) continue;
    return code;
  }
  return DEFAULT_LOCALE;
}
