import { localeInfo, type LocaleCode } from "./locales";

const formatters = new Map<string, Intl.NumberFormat | null>();

/**
 * An Intl.NumberFormat for the language, or null when this runtime has none for it (Hermes on a phone gets
 * its locale data from the OS, so a language can be missing): callers then fall back to plain digits.
 * We try the Singapore variant, then the bare language, and never throw.
 */
function numberFormat(locale: LocaleCode, minFraction: number): Intl.NumberFormat | null {
  const key = `${locale}:${minFraction}`;
  if (formatters.has(key)) return formatters.get(key) ?? null;
  let nf: Intl.NumberFormat | null = null;
  try {
    for (const tag of [localeInfo(locale).intl, locale]) {
      if (typeof Intl !== "undefined" && Intl.NumberFormat.supportedLocalesOf([tag]).length > 0) {
        nf = new Intl.NumberFormat(tag, { minimumFractionDigits: minFraction, maximumFractionDigits: minFraction === 0 ? 20 : minFraction });
        break;
      }
    }
  } catch {
    nf = null;
  }
  formatters.set(key, nf);
  return nf;
}

/** "1234567" → "1,234,567" in every language we ship (all use Latin digits and comma grouping in Singapore). */
function groupDigits(whole: string): string {
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** 1234.5 → "1,234.5". Intl when the runtime has the language, else a plain grouped fallback. */
export function formatNumber(n: number, locale: LocaleCode): string {
  const nf = numberFormat(locale, 0);
  if (nf) return nf.format(n);
  const [whole, frac] = String(n).split(".");
  const sign = whole.startsWith("-") ? "-" : "";
  return `${sign}${groupDigits(whole.replace("-", ""))}${frac ? `.${frac}` : ""}`;
}

/** 3950 → "S$39.50", 100000 → "S$1,000.00". The symbol is "S$" in every language: it is what Singaporeans write. */
export function formatMoney(cents: number, locale: LocaleCode): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(Math.round(cents));
  const nf = numberFormat(locale, 2);
  const body = nf ? nf.format(abs / 100) : `${groupDigits(String(Math.floor(abs / 100)))}.${String(abs % 100).padStart(2, "0")}`;
  return `${sign}S$${body}`;
}
