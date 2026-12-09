import type { JobSide } from "@/features/jobs/jobFormat";
import { MESSAGE_MAX } from "@/api/messages";

/**
 * Short replies one tap inserts into the message box. No places, no phone numbers, and nothing that
 * asks the other side for contact details: the chat is the only place the two talk.
 */
export const QUICK_REPLIES: Record<JobSide, readonly string[]> = {
  HANDYMAN: ["On my way", "Running a few minutes late", "I’ve arrived", "Could you send a photo?", "Job is done"],
  CUSTOMER: ["I’m home", "Please come to the door", "Running late, please wait", "Thank you"],
};

/** The draft with the reply added after a space; the draft is returned unchanged if the reply wouldn’t fit. */
export function withReply(draft: string, reply: string): string {
  const next = draft.trim() ? `${draft.replace(/\s+$/, "")} ${reply}` : reply;
  return next.length > MESSAGE_MAX ? draft : next;
}
