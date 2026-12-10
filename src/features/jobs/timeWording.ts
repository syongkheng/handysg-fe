import { ApiError } from "@/api/ApiError";
import type { TimeSlot } from "@/api/jobs";
import { authErrorMessage } from "@/features/auth/authErrors";
import { t } from "@/i18n";
import { whenLabel } from "./jobFormat";

/** "Tomorrow, 9am – 12pm". */
export const timeLabel = (scheduledDate: string, timeSlot: TimeSlot) => whenLabel({ urgency: "SCHEDULED", scheduledDate, timeSlot });

/** The same, mid-sentence: "tomorrow, 9am – 12pm". */
export const timeInSentence = (scheduledDate: string, timeSlot: TimeSlot) => timeLabel(scheduledDate, timeSlot).replace(/^(Today|Tomorrow)/, (w) => w.toLowerCase());

export const sameTime = () => t("panel.time.same");

export function timeErrorMessage(e: unknown): string {
  if (!(e instanceof ApiError)) return authErrorMessage(e);
  if (e.code === "proposal_changed") return t("panel.time.err.changed");
  if (e.code === "time_unavailable") return t("panel.time.err.passed");
  if (e.code === "job_started") return t("panel.time.err.started");
  if (e.code === "job_state_changed") return t("panel.time.err.moved");
  if (e.code === "too_many_requests") return t("panel.time.err.tooMany");
  if (e.fieldName === "scheduledDate" || e.fieldName === "timeSlot") return e.typeOfError === "format" ? sameTime() : t("panel.time.err.unbookable");
  return authErrorMessage(e);
}
