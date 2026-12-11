import type { JobSide } from "@/features/jobs/jobFormat";
import { MESSAGE_MAX } from "@/api/messages";
import { t } from "@/i18n";

/**
 * Short replies one tap inserts into the message box. No places, no phone numbers, and nothing that
 * asks the other side for contact details: the chat is the only place the two talk.
 */
export const QUICK_REPLIES: Record<JobSide, readonly string[]> = {
  get HANDYMAN() {
    return [t("chat.qr.h1"), t("chat.qr.h2"), t("chat.qr.h3"), t("chat.qr.h4"), t("chat.qr.h5")];
  },
  get CUSTOMER() {
    return [t("chat.qr.c1"), t("chat.qr.c2"), t("chat.qr.c3"), t("chat.qr.c4")];
  },
};

/** The draft with the reply added after a space; the draft is returned unchanged if the reply wouldn’t fit. */
export function withReply(draft: string, reply: string): string {
  const next = draft.trim() ? `${draft.replace(/\s+$/, "")} ${reply}` : reply;
  return next.length > MESSAGE_MAX ? draft : next;
}
