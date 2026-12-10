import { catalogs, type MessageKey, type Messages } from "./messages";
import { formatNumber } from "./format";
import { DEFAULT_LOCALE, type LocaleCode } from "./locales";
import type { Placeholders } from "./types";

type Vars = Record<string, string | number>;

export type PlainKey = { [K in MessageKey]: Messages[K] extends string ? K : never }[MessageKey];
export type PluralKey = { [K in MessageKey]: Messages[K] extends string ? never : K }[MessageKey];

type VarsArg<K extends MessageKey> = [Placeholders<Messages[K]>] extends [never] ? [] : [vars: { [P in Placeholders<Messages[K]>]: string | number }];

/** Translate a plain message. Placeholders are required by name when the English text has any. */
export type TFunction = <K extends PlainKey>(key: K, ...vars: VarsArg<K>) => string;
/** Translate a counted message; `{count}` is filled in (formatted for the language) alongside other placeholders. */
export type TnFunction = <K extends PluralKey>(key: K, count: number, ...vars: VarsArg<K>) => string;

/** zh and ms have one plural form; en and ta separate exactly 1. */
export function pluralCategory(locale: LocaleCode, n: number): "one" | "other" {
  return (locale === "en" || locale === "ta") && n === 1 ? "one" : "other";
}

/** Every key warned about already, so a missing one is reported once, not on every render. */
const warned = new Set<string>();
/** Dev only: tell the developer. Never throws, never shown to the user. */
function warnOnce(message: string) {
  if (typeof __DEV__ !== "undefined" && !__DEV__) return;
  if (warned.has(message)) return;
  warned.add(message);
  console.warn(`[i18n] ${message}`);
}

function fill(text: string, vars: Vars | undefined, locale: LocaleCode, key: string): string {
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => {
    const v = vars?.[name];
    if (v === undefined) {
      warnOnce(`"${key}" needs {${name}}`);
      return whole;
    }
    return typeof v === "number" ? formatNumber(v, locale) : v;
  });
}

function lookup(locale: LocaleCode, key: string) {
  const own = (catalogs[locale] as Record<string, unknown>)[key];
  if (own !== undefined) return own;
  if (locale !== DEFAULT_LOCALE) warnOnce(`"${key}" is missing in ${locale}; showing English`);
  return (catalogs[DEFAULT_LOCALE] as Record<string, unknown>)[key];
}

export function translate(locale: LocaleCode, key: string, vars?: Vars): string {
  const msg = lookup(locale, key);
  if (typeof msg === "string") return fill(msg, vars, locale, key);
  warnOnce(`"${key}" is not a plain message`);
  return key;
}

export function translatePlural(locale: LocaleCode, key: string, count: number, vars?: Vars): string {
  const msg = lookup(locale, key);
  if (msg && typeof msg === "object") {
    const form = (msg as { one: string; other: string })[pluralCategory(locale, count)];
    return fill(form, { ...vars, count }, locale, key);
  }
  warnOnce(`"${key}" is not a plural message`);
  return key;
}

export const bindT = (locale: LocaleCode): TFunction => ((key: string, vars?: Vars) => translate(locale, key, vars)) as TFunction;
export const bindTn = (locale: LocaleCode): TnFunction => ((key: string, count: number, vars?: Vars) => translatePlural(locale, key, count, vars)) as TnFunction;
