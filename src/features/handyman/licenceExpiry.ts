/**
 * A licence's expiry, as the backend applies it: `expiresOn` is the last day it's valid, by
 * Singapore's date. The server decides; this reads the admin's typed date and words it for people.
 */
import type { HandymanApplication } from "@/api/handyman";
import type { DateParts } from "@/features/age/dateOfBirth";
import { formatDate, sgDate } from "@/features/jobs/jobFormat";
import { t } from "@/i18n";

/** The backend's guard against a mistyped year. */
export const EXPIRY_MAX_YEARS = 10;
/** From this many days before the last one, say how long is left. */
export const EXPIRY_SOON_DAYS = 30;

// Staff-only wording (the approval form), English by design.
export const EXPIRY_REFUSED = "HandySG couldn’t accept that date. Please check it against the licence."; // i18n-ok

/** The typed expiry date as YYYY-MM-DD, or what is wrong with it. */
export function readExpiryDate({ day, month, year }: DateParts, now = new Date()): { iso: string; error?: never } | { iso?: never; error: string } {
  if (!/^\d{1,2}$/.test(day) || !/^\d{1,2}$/.test(month) || !/^\d{4}$/.test(year)) return { error: "Please enter the full expiry date from the licence." } // i18n-ok;
  const iso = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso) return { error: "That date doesn’t seem to exist. Please check the day, month and year." } // i18n-ok;
  const today = sgDate(0, now);
  if (iso < today) return { error: "That date has passed, so this licence has expired. Reject it and ask for a current one." } // i18n-ok;
  if (iso > `${Number(today.slice(0, 4)) + EXPIRY_MAX_YEARS}${today.slice(4)}`) return { error: `That’s more than ${EXPIRY_MAX_YEARS} years away. Please check the year.` } // i18n-ok;
  return { iso };
}

/** Whole days from Singapore's today to that day: 0 on the last valid day, negative after it. */
export function daysUntil(date: string, now = new Date()): number {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${sgDate(0, now)}T00:00:00Z`)) / 86_400_000);
}

export interface ExpiryWords {
  label: string;
  value: string;
  /** One line more, when there's something to know or do. */
  note?: string;
  urgent: boolean;
}

/** What a handyman is told about their licence's expiry, or undefined if there's nothing to tell. */
export function expiryWords(a: Pick<HandymanApplication, "status" | "expiresOn" | "canRenew" | "renewalPending">, now = new Date()): ExpiryWords | undefined {
  if (!a.expiresOn || (a.status !== "APPROVED" && a.status !== "EXPIRED")) return undefined;
  const value = formatDate(a.expiresOn);
  const left = daysUntil(a.expiresOn, now);
  if (a.status === "EXPIRED" || left < 0) {
    if (a.renewalPending) return { label: t("handyman.exp.wasValid"), value, note: t("handyman.exp.renewPending"), urgent: true };
    return { label: t("handyman.exp.wasValid"), value, note: t("handyman.exp.expired"), urgent: true };
  }
  if (a.canRenew) {
    const inWords = left === 0 ? t("handyman.exp.lastDay") : left === 1 ? t("handyman.exp.tomorrow") : t("handyman.exp.inDays", { n: String(left) });
    return { label: t("handyman.exp.expiresOn"), value: `${value} (${inWords})`, note: t("handyman.exp.canRenew"), urgent: left <= EXPIRY_SOON_DAYS };
  }
  if (a.renewalPending) return { label: t("handyman.exp.validUntil"), value, urgent: false };
  if (left > EXPIRY_SOON_DAYS) return { label: t("handyman.exp.validUntil"), value, urgent: false };
  const when = left === 0 ? t("handyman.exp.todayLast") : left === 1 ? t("handyman.exp.afterTomorrow") : t("handyman.exp.daysLeft", { n: String(left) });
  return { label: t("handyman.exp.validUntil"), value, note: t("handyman.exp.note", { when }), urgent: true };
}
