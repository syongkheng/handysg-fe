import { ApiError } from "@/api/ApiError";
import type { TimeSlot } from "@/api/jobs";
import { authErrorMessage } from "@/features/auth/authErrors";
import { whenLabel } from "./jobFormat";

/** "Tomorrow, 9am – 12pm". */
export const timeLabel = (scheduledDate: string, timeSlot: TimeSlot) => whenLabel({ urgency: "SCHEDULED", scheduledDate, timeSlot });

/** The same, mid-sentence: "tomorrow, 9am – 12pm". */
export const timeInSentence = (scheduledDate: string, timeSlot: TimeSlot) => timeLabel(scheduledDate, timeSlot).replace(/^(Today|Tomorrow)/, (w) => w.toLowerCase());

export const SAME_TIME = "That’s when it’s booked now. Please pick another day or time.";

export function timeErrorMessage(e: unknown): string {
  if (!(e instanceof ApiError)) return authErrorMessage(e);
  if (e.code === "proposal_changed") return "The proposed time changed in the meantime. Please check what’s here now.";
  if (e.code === "time_unavailable") return "That time has already passed. Please propose another.";
  if (e.code === "job_started") return "Work has started, so the time can’t be changed now.";
  if (e.code === "job_state_changed") return "The job has moved on, so the time can’t be changed this way now.";
  if (e.code === "too_many_requests") return "You’ve proposed a few times in a row. Please try again later.";
  if (e.fieldName === "scheduledDate" || e.fieldName === "timeSlot") return e.typeOfError === "format" ? SAME_TIME : "That time can’t be booked any more. Please pick another.";
  return authErrorMessage(e);
}
