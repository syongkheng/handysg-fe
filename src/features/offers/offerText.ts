import { ApiError } from "@/api/ApiError";
import type { CustomerJob } from "@/api/jobs";
import type { CustomerOffer } from "@/api/offers";
import type { TradeId } from "@/features/home/trades.en";
import { authErrorMessage } from "@/features/auth/authErrors";
import { formatFee, tradeName } from "@/features/jobs/jobFormat.en";

/** Offers are on for this job when the server sends a count on an open job: then the app lists offers. Absent = as before. */
export const offersOn = (job: Pick<CustomerJob, "status"> & { offerCount?: number | null }): boolean => job.status === "OPEN" && typeof job.offerCount === "number";

/** Offers waiting for the customer's answer. */
export const offersToReview = (job: Pick<CustomerJob, "status"> & { offerCount?: number | null }): number => (offersOn(job) ? (job.offerCount as number) : 0);

export const offerCountText = (n: number): string => `${n} ${n === 1 ? "offer" : "offers"}`;

/** "Licensed plumber (PUB)", "Licensed electrician (EMA)"; a locksmith or no licence gets no badge. */
export function licenceBadge(type: CustomerOffer["handyman"]["licenceType"], trade: TradeId): string | undefined {
  if (type !== "PUB" && type !== "EMA") return undefined;
  return `Licensed ${tradeName(trade).toLowerCase()} (${type})`;
}

/** "4.6 (12 ratings)", "New" while there are none; never a number without ratings. */
export function offerRating(r: CustomerOffer["handyman"]["rating"]): string {
  if (r.count === 0) return "New";
  const n = `${r.count} ${r.count === 1 ? "rating" : "ratings"}`;
  return r.average === null ? n : `${r.average.toFixed(1)} (${n})`;
}

export const jobsDoneText = (n: number): string => `${n} ${n === 1 ? "job" : "jobs"} done`;

/** "Can be there in about 1 hour": urgent offers only. */
export function offerEta(minutes: number | null): string | undefined {
  if (!minutes || minutes < 1) return undefined;
  if (minutes < 60) return `Can be there in about ${minutes} minutes`;
  const hours = minutes / 60;
  const h = Number.isInteger(hours) ? String(hours) : hours.toFixed(1);
  return `Can be there in about ${h} ${hours === 1 ? "hour" : "hours"}`;
}

export const offerQuoteLine = (quote: CustomerOffer["quote"]): string => (quote ? `${formatFee(quote.totalCents)} including the call-out fee` : "No quote yet");

const ERRORS: Record<string, string> = {
  offer_unavailable: "That handyman can’t take the job right now. Choose another.",
  handyman_too_busy: "That handyman can’t take the job right now. Choose another.",
  quote_changed: "That handyman changed their quote, so nothing was chosen. Check the new quote, then choose again.",
  job_state_changed: "The job changed while you were choosing, so nothing was chosen. Please look again.",
  job_unavailable: "This job was cancelled, so there’s nothing to choose.",
  job_has_offers: "Handymen have offered on this job, so it can’t be edited. Decline all the offers to change it, or cancel the job.",
  chat_closed: "This chat has closed, so your message wasn’t sent.",
};

/** What went wrong with choosing or declining an offer, in plain words. */
export function offerErrorMessage(e: unknown): string {
  if (e instanceof ApiError && e.httpStatus === 409 && ERRORS[e.code]) return ERRORS[e.code];
  if (e instanceof ApiError && e.httpStatus === 429) return "You’ve answered a lot of offers in a short time. Please try again a little later.";
  return authErrorMessage(e);
}

export const CHOOSE_NOTE = "The job is then locked to them, they see your address, and the other offers are declined.";

/** The choose dialog's text. */
export function chooseMessage(username: string, quote: CustomerOffer["quote"]): string {
  const q = quote ? `Choosing also approves their quote of ${formatFee(quote.totalCents)}.` : "They will send a quote after you choose.";
  return `${username}: ${CHOOSE_NOTE} ${q}`;
}

export const DECLINE_MESSAGE = "They won’t be able to offer on this job again, and they’ll be told you declined.";

/** Edits are blocked while offers wait. */
export const EDIT_BLOCKED_NOTE = "To change this job, decline all the offers first. You can still cancel it.";
