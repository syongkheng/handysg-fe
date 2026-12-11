import { ApiError } from "@/api/ApiError";
import type { CustomerJob } from "@/api/jobs";
import type { CustomerOffer } from "@/api/offers";
import type { TradeId } from "@/features/home/trades";
import { authErrorMessage } from "@/features/auth/authErrors";
import { formatFee, tradeName } from "@/features/jobs/jobFormat";
import { t, tn } from "@/i18n";

/** Offers are on for this job when the server sends a count on an open job: then the app lists offers. Absent = as before. */
export const offersOn = (job: Pick<CustomerJob, "status"> & { offerCount?: number | null }): boolean => job.status === "OPEN" && typeof job.offerCount === "number";

/** Offers waiting for the customer's answer. */
export const offersToReview = (job: Pick<CustomerJob, "status"> & { offerCount?: number | null }): number => (offersOn(job) ? (job.offerCount as number) : 0);

export const offerCountText = (n: number): string => tn("job.pill.offers", n);

/** "Licensed plumber (PUB)", "Licensed electrician (EMA)"; a locksmith or no licence gets no badge. */
export function licenceBadge(type: CustomerOffer["handyman"]["licenceType"], trade: TradeId): string | undefined {
  if (type !== "PUB" && type !== "EMA") return undefined;
  return t("offers.licensed", { trade: tradeName(trade).toLowerCase(), type });
}

/** "4.6 (12 ratings)", "New" while there are none; never a number without ratings. */
export function offerRating(r: CustomerOffer["handyman"]["rating"]): string {
  if (r.count === 0) return t("offers.rating.new");
  const n = tn("offers.rating.n", r.count);
  return r.average === null ? n : t("offers.rating.withAvg", { avg: r.average.toFixed(1), n });
}

export const jobsDoneText = (n: number): string => tn("offers.jobsDone", n);

/** "Can be there in about 1 hour": urgent offers only. */
export function offerEta(minutes: number | null): string | undefined {
  if (!minutes || minutes < 1) return undefined;
  if (minutes < 60) return t("offers.eta.minutes", { minutes: String(minutes) });
  const hours = minutes / 60;
  if (hours === 1) return t("offers.eta.hour");
  return t("offers.eta.hours", { hours: Number.isInteger(hours) ? String(hours) : hours.toFixed(1) });
}

export const offerQuoteLine = (quote: CustomerOffer["quote"]): string => (quote ? t("offers.quote.total", { total: formatFee(quote.totalCents) }) : t("offers.quote.none"));

const ERRORS: Record<string, () => string> = {
  offer_unavailable: () => t("offers.err.unavailable"),
  handyman_too_busy: () => t("offers.err.unavailable"),
  quote_changed: () => t("offers.err.quoteChanged"),
  job_state_changed: () => t("offers.err.stateChanged"),
  job_unavailable: () => t("offers.err.jobUnavailable"),
  job_has_offers: () => t("offers.err.hasOffers"),
  chat_closed: () => t("offers.err.chatClosed"),
};

/** What went wrong with choosing or declining an offer, in plain words. */
export function offerErrorMessage(e: unknown): string {
  if (e instanceof ApiError && e.httpStatus === 409 && ERRORS[e.code]) return ERRORS[e.code]();
  if (e instanceof ApiError && e.httpStatus === 429) return t("offers.err.tooMany");
  return authErrorMessage(e);
}

/** The choose dialog's text. */
export function chooseMessage(username: string, quote: CustomerOffer["quote"]): string {
  return quote ? t("offers.chooseMsgQuote", { name: username, total: formatFee(quote.totalCents) }) : t("offers.chooseMsgNoQuote", { name: username });
}

export const declineMessage = (): string => t("offers.declineMsg");

/** Edits are blocked while offers wait. */
export const editBlockedNote = (): string => t("offers.editBlocked");
