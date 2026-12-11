import { ApiError } from "@/api/ApiError";
import type { OfferStatus } from "@/api/handymanJobs";
import { authErrorMessage } from "@/features/auth/authErrors";
import { t } from "@/i18n";

/** "30 min", "1 h", "1.5 h", "2 h": how long an urgent offer says it takes to arrive. */
export function etaText(minutes: number): string {
  if (minutes < 60) return t("offers.h.min", { m: String(minutes) });
  const hours = minutes / 60;
  return t("offers.h.hours", { h: Number.isInteger(hours) ? String(hours) : hours.toFixed(1) });
}

export const enoughOffersText = (): string => t("workjob.enoughOffers");

const OFFER_ERRORS: Record<string, () => string> = {
  enough_offers: () => t("offers.h.err.enough"),
  too_many_open_offers: () => t("offers.h.err.tooManyOpen"),
  offer_withdrawn: () => t("offers.h.err.withdrawn"),
  job_unavailable: () => t("offers.h.err.cancelled"),
  job_taken: () => t("offers.h.err.taken"),
  job_state_changed: () => t("offers.h.err.answered"),
  offers_required: () => t("offers.h.err.required"),
};

/** What went wrong with an offer, quote on an offer or withdrawal, in plain words. */
export function offerErrorMessage(e: unknown): string {
  if (e instanceof ApiError && e.httpStatus === 409 && OFFER_ERRORS[e.code]) return OFFER_ERRORS[e.code]();
  if (e instanceof ApiError && e.httpStatus === 404) return t("offers.h.err.notAvailable");
  if (e instanceof ApiError && e.httpStatus === 429) return t("offers.h.err.tooMany");
  return authErrorMessage(e);
}

/** How a closed offer ended, from my side. */
export const offerOutcome = (status: Exclude<OfferStatus, "ACTIVE">): string => t(`offers.h.outcome.${status}`);

export const withdrawTitle = (): string => t("workjob.withdrawDlg.title");
export const withdrawMessage = (): string => t("workjob.withdrawDlg.msg");
