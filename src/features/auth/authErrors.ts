import { ApiError } from "@/api/ApiError";
import { t } from "@/i18n";

/** A message for an auth API failure that's safe and useful to show as is. */
export function authErrorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.code === "too_many_requests") return t("auth.tooManyAttempts");
    if (e.code === "job_has_offers") return t("offers.err.hasOffers");
    return e.message;
  }
  return t("auth.somethingWrong");
}
