import { t } from "@/i18n";

/**
 * Date of birth rules, as the backend applies them (backend/src/utils/age.ts): the date is checked
 * against Singapore's today, and someone born on 29 February turns 18 on 1 March in other years.
 * The server decides; this only catches mistakes early.
 */
export interface DateParts {
  day: string;
  month: string;
  year: string;
}

export const EMPTY_DATE: DateParts = { day: "", month: "", year: "" };

export const MINIMUM_AGE = 18;
const EARLIEST_YEAR = 1900;
/** In the language in use. */
export const underAgeMessage = (): string => t("account.underAge", { min: String(MINIMUM_AGE) });

/** Singapore has no daylight saving: always UTC+8. */
const singaporeToday = (now: Date) => new Date(now.getTime() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);

/** The typed date as YYYY-MM-DD, or what is wrong with it. */
export function readDateOfBirth({ day, month, year }: DateParts, now = new Date()): { iso: string; error?: never } | { iso?: never; error: string } {
  if (!/^\d{1,2}$/.test(day) || !/^\d{1,2}$/.test(month) || !/^\d{4}$/.test(year)) return { error: t("account.dobFull") };
  const iso = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso) return { error: t("account.dobNotExist") };
  if (iso > singaporeToday(now)) return { error: t("account.dobFuture") };
  if (Number(year) < EARLIEST_YEAR) return { error: t("account.dobYear", { year: String(EARLIEST_YEAR) }) };
  return { iso };
}

/** Completed years of age today in Singapore of someone born on this date (YYYY-MM-DD). */
export function ageInYears(iso: string, now = new Date()): number {
  const today = singaporeToday(now);
  return Number(today.slice(0, 4)) - Number(iso.slice(0, 4)) - (today.slice(4) < iso.slice(4) ? 1 : 0);
}

/** Whether someone born on this date (YYYY-MM-DD) is old enough today in Singapore. */
export function isAdult(iso: string, now = new Date()): boolean {
  return ageInYears(iso, now) >= MINIMUM_AGE;
}

/** "5 March 2010", so a swapped day and month is easy to spot. */
export function formatDateOfBirth(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  return t("account.dobDate", { day: String(day), month: t(`account.monthName.${month}` as "account.monthName.1"), year: String(year) });
}
