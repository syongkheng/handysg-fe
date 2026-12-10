import { LOCALES, type LocaleCode } from "@/i18n";

/** The languages the app offers, each named in its own script. `reviewed: false` = draft translation. */
export const LANGUAGES = LOCALES.map((l) => ({ code: l.code, label: l.nativeName, reviewed: l.reviewed }));

export type LanguageCode = LocaleCode;

/** What the Language row on Profile shows: the language in use, in its own script. */
export function languageRowValue(locale: LocaleCode): string {
  return LANGUAGES.find((l) => l.code === locale)?.label ?? "";
}
