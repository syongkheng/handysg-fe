import { ApiError } from "@/api/ApiError";
import type { OfferStatus } from "@/api/handymanJobs";
import { authErrorMessage } from "@/features/auth/authErrors";

/** "30 min", "1 h", "1.5 h", "2 h": how long an urgent offer says it takes to arrive. */
export function etaText(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = minutes / 60;
  return `${Number.isInteger(hours) ? hours : hours.toFixed(1)} h`;
}

export const ENOUGH_OFFERS_TEXT = "This job already has enough offers";

const OFFER_ERRORS: Record<string, string> = {
  enough_offers: "This job already has enough offers. You can’t offer on it now.",
  too_many_open_offers: "You have as many offers waiting as HandySG allows. Withdraw one, or wait for an answer, then try again.",
  offer_withdrawn: "You withdrew your offer on this job, so you can’t offer on it again.",
  job_unavailable: "This job was cancelled, so there’s nothing to offer on.",
  job_taken: "The customer already chose a handyman for this job.",
  job_state_changed: "This offer has already been answered, so it can’t be changed.",
  offers_required: "Jobs now go by offer. Please offer to do this job and the customer will choose.",
};

/** What went wrong with an offer, quote on an offer or withdrawal, in plain words. */
export function offerErrorMessage(e: unknown): string {
  if (e instanceof ApiError && e.httpStatus === 409 && OFFER_ERRORS[e.code]) return OFFER_ERRORS[e.code];
  if (e instanceof ApiError && e.httpStatus === 404) return "This job isn’t available to you any more.";
  if (e instanceof ApiError && e.httpStatus === 429) return "You’ve sent a lot of offers in a short time. Please try again a little later.";
  return authErrorMessage(e);
}

/** How a closed offer ended, from my side. */
export const OFFER_OUTCOME: Record<Exclude<OfferStatus, "ACTIVE">, string> = {
  CHOSEN: "You were chosen",
  NOT_CHOSEN: "Not chosen",
  DECLINED: "Declined by the customer",
  WITHDRAWN: "Withdrawn",
};

export const WITHDRAW_TITLE = "Withdraw your offer?";
export const WITHDRAW_MESSAGE = "The customer won’t see your offer any more, and you can’t offer on this job again.";
