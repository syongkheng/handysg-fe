import { ApiError } from "@/api/ApiError";
import { t } from "@/i18n";

/** A message for an auth API failure that's safe and useful to show as is. */
export function authErrorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.code === "too_many_requests") return t("auth.tooManyAttempts");
    if (e.code === "job_has_offers") return "Handymen have offered on this job, so it can’t be edited. Decline all the offers to change it, or cancel the job.";
    return e.message;
  }
  return t("auth.somethingWrong");
}
