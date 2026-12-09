import type { Notification } from "@/api/notifications";
import type { IconName } from "@/components";
import { tradeName } from "@/features/jobs/jobFormat";

/** What a notice says, to whoever it was sent to. */
export function notificationTitle(n: Pick<Notification, "type" | "side" | "by" | "reasonCode" | "trade">): string {
  const trade = tradeName(n.trade).toLowerCase();
  const mine = n.side === "HANDYMAN";
  const staff = n.reasonCode === "ADMIN_CLOSED";
  const them = mine ? "The customer" : `Your ${trade}`;
  switch (n.type) {
    case "ACCEPTED":
      return mine ? "You accepted a job" : `Your job was accepted by ${/^[aeiou]/.test(trade) ? "an" : "a"} ${trade}`;
    case "QUOTE_SENT":
      return mine ? "Your quote was sent" : `Your ${trade} sent a quote`;
    case "QUOTE_APPROVED":
      return mine ? "Your quote was approved" : "You approved the quote";
    case "QUOTE_DECLINED":
      return mine ? "Your quote was declined" : "You declined the quote";
    case "ON_THE_WAY":
      return mine ? "You’re on your way" : `Your ${trade} is on the way`;
    case "ARRIVED":
      return mine ? "You’ve arrived" : `Your ${trade} has arrived`;
    case "STARTED":
      return "Work has started";
    case "DONE":
      return mine ? "You marked the job done" : `Your ${trade} says the job is done`;
    case "CONFIRMED":
      if (staff) return "HandySG staff closed the job as done";
      return mine ? "The customer confirmed the job is done" : "You confirmed the job is done";
    case "NOT_DONE":
      return mine ? "The customer says the job isn’t finished" : "You said the job isn’t finished";
    case "CANCELLED":
      if (staff) return "HandySG staff cancelled the job";
      if (n.reasonCode === "CUSTOMER_NOT_HOME") return mine ? "You closed the job: no one was home" : "Your job was closed: no one was home";
      if (mine) return n.by === "CUSTOMER" ? "The customer cancelled the job" : "The job was cancelled";
      return "Your job was cancelled";
    case "RELEASED":
      if (mine) return "A job is no longer yours";
      return n.by === "HANDYMAN" ? `Your ${trade} gave up the job. It’s open again` : `Your ${trade} can’t carry on. Your job is open again`;
    case "EXPIRED":
      return "No one accepted your job in time";
    case "TIME_PROPOSED":
      return n.by === n.side ? "You proposed a new time" : `${them} proposed a new time`;
    case "TIME_ACCEPTED":
      return n.by === n.side ? "You accepted the new time" : `${them} accepted the new time`;
    case "TIME_DECLINED":
      return n.by === n.side ? "You declined the new time" : `${them} declined the new time`;
    case "TIME_WITHDRAWN":
      return n.by === n.side ? "You withdrew your new time" : `${them} withdrew the proposed time`;
    case "MESSAGE":
      return mine ? "New message from the customer" : `New message from your ${trade}`;
    default:
      return "Your job was updated";
  }
}

export function notificationIcon(type: Notification["type"]): IconName {
  switch (type) {
    case "MESSAGE":
      return "message";
    case "TIME_PROPOSED":
    case "TIME_ACCEPTED":
    case "TIME_DECLINED":
    case "TIME_WITHDRAWN":
      return "calendar";
    case "ON_THE_WAY":
    case "ARRIVED":
      return "pin";
    case "DONE":
    case "CONFIRMED":
    case "QUOTE_APPROVED":
      return "checkCircle";
    case "CANCELLED":
    case "RELEASED":
    case "EXPIRED":
      return "close";
    case "QUOTE_SENT":
    case "QUOTE_DECLINED":
    case "NOT_DONE":
      return "alert";
    default:
      return "bell";
  }
}

/** The page a notice (and the live banner) opens: the chat for a message, otherwise the job, for the reader's side. */
export function notificationPath(type: string, side: "CUSTOMER" | "HANDYMAN"): "/work/[id]/messages" | "/job/[id]/messages" | "/work/[id]" | "/job/[id]" {
  const work = side === "HANDYMAN";
  return type === "MESSAGE" ? (work ? "/work/[id]/messages" : "/job/[id]/messages") : work ? "/work/[id]" : "/job/[id]";
}
