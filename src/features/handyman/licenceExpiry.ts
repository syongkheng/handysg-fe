/**
 * A licence's expiry, as the backend applies it: `expiresOn` is the last day it's valid, by
 * Singapore's date. The server decides; this reads the admin's typed date and words it for people.
 */
import type { HandymanApplication } from "@/api/handyman";
import type { DateParts } from "@/features/age/dateOfBirth";
import { formatDate, sgDate } from "@/features/jobs/jobFormat.en";

/** The backend's guard against a mistyped year. */
export const EXPIRY_MAX_YEARS = 10;
/** From this many days before the last one, say how long is left. */
export const EXPIRY_SOON_DAYS = 30;

export const EXPIRY_REFUSED = "HandySG couldn’t accept that date. Please check it against the licence.";

/** The typed expiry date as YYYY-MM-DD, or what is wrong with it. */
export function readExpiryDate({ day, month, year }: DateParts, now = new Date()): { iso: string; error?: never } | { iso?: never; error: string } {
  if (!/^\d{1,2}$/.test(day) || !/^\d{1,2}$/.test(month) || !/^\d{4}$/.test(year)) return { error: "Please enter the full expiry date from the licence." };
  const iso = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso) return { error: "That date doesn’t seem to exist. Please check the day, month and year." };
  const today = sgDate(0, now);
  if (iso < today) return { error: "That date has passed, so this licence has expired. Reject it and ask for a current one." };
  if (iso > `${Number(today.slice(0, 4)) + EXPIRY_MAX_YEARS}${today.slice(4)}`) return { error: `That’s more than ${EXPIRY_MAX_YEARS} years away. Please check the year.` };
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
    if (a.renewalPending) return { label: "Licence was valid until", value, note: "Renewal under review. You can’t take new jobs for this trade until it is approved.", urgent: true };
    return { label: "Licence was valid until", value, note: "It has expired, so you can’t take new jobs for this trade. Apply again with your renewed licence.", urgent: true };
  }
  if (a.canRenew) {
    const inWords = left === 0 ? "today is its last day" : left === 1 ? "tomorrow" : `in ${left} days`;
    return { label: "Licence expires on", value: `${value} (${inWords})`, note: "You can renew it now. Your current licence keeps working until it expires.", urgent: left <= EXPIRY_SOON_DAYS };
  }
  if (a.renewalPending) return { label: "Licence valid until", value, urgent: false };
  if (left > EXPIRY_SOON_DAYS) return { label: "Licence valid until", value, urgent: false };
  const when = left === 0 ? "Today is its last day." : left === 1 ? "It expires after tomorrow." : `${left} days left after today.`;
  return { label: "Licence valid until", value, note: `${when} You can apply with your renewed licence once this one has expired.`, urgent: true };
}
