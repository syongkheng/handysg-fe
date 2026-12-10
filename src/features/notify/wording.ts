import type { JobNotification, LicenceNoticeType } from "@/api/notifications";
import type { IconName } from "@/components";
import { TRADES } from "@/features/home/trades";
import { tradeName } from "@/features/jobs/jobFormat";

/** What a notice says, to whoever it was sent to. */
export function notificationTitle(n: Pick<JobNotification, "type" | "side" | "by" | "reasonCode" | "trade">): string {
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
    case "OFFER_MADE":
      return `${capital(withArticle(n.trade))} offered to do your job`;
    case "OFFER_QUOTED":
      return `${capital(withArticle(n.trade))} sent a quote`;
    case "OFFER_CHOSEN":
      return "You were chosen";
    case "OFFER_NOT_CHOSEN":
      return "The customer chose another handyman";
    case "OFFER_DECLINED":
      return "The customer declined your offer";
    case "DONE_NUDGE":
      return `Your ${trade} says the job is done. Please confirm or tell us if it is not done.`;
    case "RATE_NUDGE":
      return `How did your ${trade} job go? Leave a rating.`;
    case "MESSAGE":
      return mine ? "New message from the customer" : `New message from your ${trade}`;
    default:
      return "Your job was updated";
  }
}

/** "a plumber", "an electrician"; "a handyman" when the trade isn't known. */
const withArticle = (trade: string): string => TRADES.find((t) => t.id === trade)?.withArticle ?? "a handyman";
const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** An offer notice opens the job at its offers. */
export const opensOffers = (type: string): boolean => type === "OFFER_MADE" || type === "OFFER_QUOTED";

/** Extra page params for a notice: offer ones scroll the job to its offers, the rating reminder to its rating. (A done reminder needs none: the next-step card is at the top.) */
export const noticeParams = (type: string): { to?: "offers" | "rating" } => (opensOffers(type) ? { to: "offers" } : type === "RATE_NUDGE" ? { to: "rating" } : {});

export function notificationIcon(type: JobNotification["type"]): IconName {
  switch (type) {
    case "OFFER_MADE":
    case "OFFER_QUOTED":
      return "bell";
    case "MESSAGE":
      return "message";
    case "OFFER_CHOSEN":
      return "checkCircle";
    case "DONE_NUDGE":
      return "alert";
    case "RATE_NUDGE":
      return "star";
    case "OFFER_NOT_CHOSEN":
    case "OFFER_DECLINED":
      return "close";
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
export function notificationPath(type: string, side: "CUSTOMER" | "HANDYMAN"): "/work/[id]/messages" | "/job/[id]/messages" | "/work/[id]" | "/job/[id]" | "/work" {
  const work = side === "HANDYMAN";
  // The job isn't mine (another was chosen, or I was declined): the page is My offers, not the job. Being chosen opens the job as usual.
  if (work && isOfferClosed(type)) return "/work";
  return type === "MESSAGE" ? (work ? "/work/[id]/messages" : "/job/[id]/messages") : work ? "/work/[id]" : "/job/[id]";
}

const isOfferClosed = (type: string) => type === "OFFER_NOT_CHOSEN" || type === "OFFER_DECLINED";

/** The Work tab's "My offers" (`at` makes a later tap count too). */
export const offersParams = () => ({ view: "offers", at: String(Date.now()) });

/** The page a licence notice (and its live banner) opens: the handyman applications. */
export const LICENCE_PATH = "/handyman" as const;

/** What a licence notice says: the type and the trade only, never a reason, number or date. */
export function licenceNoticeTitle(type: string, trade: string): string {
  const t = tradeName(trade as Parameters<typeof tradeName>[0]).toLowerCase();
  switch (type as LicenceNoticeType) {
    case "APPROVED":
      return `Your ${t} licence was approved`;
    case "REJECTED":
      return `Your ${t} licence was not approved. Open the application to see why.`;
    case "RENEWAL_APPROVED":
      return `Your ${t} licence renewal was approved`;
    case "RENEWAL_REJECTED":
      return `Your ${t} licence renewal was not approved. Open the application to see why.`;
    case "REMINDER_60":
    case "REMINDER_30":
    case "REMINDER_7":
      return `Your ${t} licence expires soon`;
    case "LAPSED":
      return `Your ${t} licence has expired`;
    default:
      return `Your ${t} licence was updated`;
  }
}

export function licenceNoticeIcon(type: string): IconName {
  switch (type) {
    case "APPROVED":
    case "RENEWAL_APPROVED":
      return "checkCircle";
    case "REJECTED":
    case "RENEWAL_REJECTED":
    case "LAPSED":
      return "close";
    case "REMINDER_60":
    case "REMINDER_30":
    case "REMINDER_7":
      return "alert";
    default:
      return "bell";
  }
}
