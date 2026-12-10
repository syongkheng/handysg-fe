import { getLocales } from "expo-localization";
import { useMemo, useSyncExternalStore } from "react";
import { bindT, bindTn, translate, translatePlural, type TFunction, type TnFunction } from "./core";
import { formatMoney, formatNumber } from "./format";
import { DEFAULT_LOCALE, detectLocale, isLanguagePreference, localeInfo, type LanguagePreference, type LocaleCode } from "./locales";
import { languageStorage } from "./languageStorage";

/**
 * The app's language lives here, outside React, so wording helpers (plain functions) and components read
 * the same value. A component that shows translated text must call `useT()` (or `useLocale()`), because
 * that is what makes it redraw when the language changes; helpers it calls then use the global `t`.
 */
let preference: LanguagePreference = "system";
let current: LocaleCode = DEFAULT_LOCALE;
const listeners = new Set<() => void>();

function deviceLocale(): LocaleCode {
  try {
    return detectLocale(getLocales());
  } catch {
    return DEFAULT_LOCALE;
  }
}

function apply(pref: LanguagePreference) {
  preference = pref;
  const next = pref === "system" ? deviceLocale() : pref;
  current = next;
  // Always tell listeners: the language, or only the picker's choice ("same as phone"), may have changed.
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export const getLocale = (): LocaleCode => current;
export const getPreference = (): LanguagePreference => preference;

/** Switch language now and remember the choice. Storage trouble never blocks the switch. */
export function setLanguage(pref: LanguagePreference): void {
  apply(pref);
  languageStorage.set(pref).catch(() => {});
}

/** At start-up: use the saved choice, else follow the phone. Safe to call more than once. */
export async function initLanguage(): Promise<void> {
  let saved: string | null = null;
  try {
    saved = await languageStorage.get();
  } catch {
    saved = null;
  }
  apply(isLanguagePreference(saved) ? saved : "system");
}

/** When the app returns to the foreground: a phone that changed language is followed again, if the user follows the phone. */
export function refreshSystemLanguage(): void {
  if (preference === "system") apply("system");
}

/** Test helper: back to English with nothing saved. */
export function resetLanguage(): void {
  languageStorage.set("system").catch(() => {});
  preference = "system";
  current = DEFAULT_LOCALE;
  listeners.forEach((l) => l());
}

/**
 * Runs `fn` with the global `t`, `tn`, `money` in English, then puts the language back. For screens whose own
 * sentences are not translated yet: they call the shared helpers through this, so one sentence never mixes
 * English with translated fragments. Synchronous only.
 */
export function inEnglish<T>(fn: () => T): T {
  const was = current;
  current = "en";
  try {
    return fn();
  } finally {
    current = was;
  }
}

/** The current language outside React (wording helpers). */
export const t = ((key: string, vars?: Record<string, string | number>) => translate(current, key, vars)) as TFunction;
export const tn = ((key: string, count: number, vars?: Record<string, string | number>) => translatePlural(current, key, count, vars)) as TnFunction;
export const money = (cents: number): string => formatMoney(cents, current);
export const num = (n: number): string => formatNumber(n, current);

export interface I18n {
  locale: LocaleCode;
  preference: LanguagePreference;
  t: TFunction;
  tn: TnFunction;
  /** 3950 → "S$39.50". */
  money: (cents: number) => string;
  number: (n: number) => string;
  /** Extra line height for tall scripts (Tamil). */
  lineHeightScale: number;
}

/** Re-renders the component when the language changes; returns t, tn and formatters for it. */
/** Just the language in use, for components that only need the code. */
export function useLocale(): LocaleCode {
  return useSyncExternalStore(subscribe, getLocale, getLocale);
}

export function useT(): I18n {
  const locale = useSyncExternalStore(subscribe, getLocale, getLocale);
  const pref = useSyncExternalStore(subscribe, getPreference, getPreference);
  return useMemo(
    () => ({
      locale,
      preference: pref,
      t: bindT(locale),
      tn: bindTn(locale),
      money: (cents: number) => formatMoney(cents, locale),
      number: (n: number) => formatNumber(n, locale),
      lineHeightScale: localeInfo(locale).lineHeightScale,
    }),
    [locale, pref],
  );
}
