import type { JobNotification, LicenceNoticeType } from "@/api/notifications";
import type { IconName } from "@/components";
import { TRADES } from "@/features/home/trades";
import { tradeName } from "@/features/jobs/jobFormat";
import { t } from "@/i18n";

/** What a notice says, to whoever it was sent to. */
export function notificationTitle(n: Pick<JobNotification, "type" | "side" | "by" | "reasonCode" | "trade">): string {
  const trade = tradeName(n.trade).toLowerCase();
  const mine = n.side === "HANDYMAN";
  const staff = n.reasonCode === "ADMIN_CLOSED";
  const them = mine ? t("notify.them.customer") : t("notify.them.trade", { trade });
  const me = n.by === n.side;
  switch (n.type) {
    case "ACCEPTED":
      return mine ? t("notify.accepted.mine") : t("notify.accepted.cust", { who: withArticle(n.trade) });
    case "QUOTE_SENT":
      return mine ? t("notify.quoteSent.mine") : t("notify.quoteSent.cust", { trade });
    case "QUOTE_APPROVED":
      return mine ? t("notify.quoteApproved.mine") : t("notify.quoteApproved.cust");
    case "QUOTE_DECLINED":
      return mine ? t("notify.quoteDeclined.mine") : t("notify.quoteDeclined.cust");
    case "ON_THE_WAY":
      return mine ? t("notify.onTheWay.mine") : t("notify.onTheWay.cust", { trade });
    case "ARRIVED":
      return mine ? t("notify.arrived.mine") : t("notify.arrived.cust", { trade });
    case "STARTED":
      return t("notify.started");
    case "DONE":
      return mine ? t("notify.done.mine") : t("notify.done.cust", { trade });
    case "CONFIRMED":
      if (staff) return t("notify.confirmed.staff");
      return mine ? t("notify.confirmed.mine") : t("notify.confirmed.cust");
    case "NOT_DONE":
      return mine ? t("notify.notDone.mine") : t("notify.notDone.cust");
    case "CANCELLED":
      if (staff) return t("notify.cancelled.staff");
      if (n.reasonCode === "CUSTOMER_NOT_HOME") return mine ? t("notify.cancelled.notHomeMine") : t("notify.cancelled.notHomeCust");
      if (mine) return n.by === "CUSTOMER" ? t("notify.cancelled.byCustomer") : t("notify.cancelled.mine");
      return t("notify.cancelled.cust");
    case "RELEASED":
      if (mine) return t("notify.released.mine");
      return n.by === "HANDYMAN" ? t("notify.released.byHandyman", { trade }) : t("notify.released.other", { trade });
    case "EXPIRED":
      return t("notify.expired");
    case "TIME_PROPOSED":
      return me ? t("notify.timeProposed.me") : t("notify.timeProposed.them", { them });
    case "TIME_ACCEPTED":
      return me ? t("notify.timeAccepted.me") : t("notify.timeAccepted.them", { them });
    case "TIME_DECLINED":
      return me ? t("notify.timeDeclined.me") : t("notify.timeDeclined.them", { them });
    case "TIME_WITHDRAWN":
      return me ? t("notify.timeWithdrawn.me") : t("notify.timeWithdrawn.them", { them });
    case "OFFER_MADE":
      return t("notify.offerMade", { who: capital(withArticle(n.trade)) });
    case "OFFER_QUOTED":
      return t("notify.offerQuoted", { who: capital(withArticle(n.trade)) });
    case "OFFER_CHOSEN":
      return t("notify.offerChosen");
    case "OFFER_NOT_CHOSEN":
      return t("notify.offerNotChosen");
    case "OFFER_DECLINED":
      return t("notify.offerDeclined");
    case "DONE_NUDGE":
      return t("notify.doneNudge", { trade });
    case "RATE_NUDGE":
      return t("notify.rateNudge", { trade });
    case "JOB_OPEN":
      return t("notify.jobOpen", { trade });
    case "JOB_REMINDER":
      return mine ? t("notify.jobReminder.mine") : t("notify.jobReminder.cust");
    case "MESSAGE":
      return mine ? t("notify.message.mine") : t("notify.message.cust", { trade });
    default:
      return t("notify.updated");
  }
}

/** "a plumber", "an electrician"; "a handyman" when the trade isn't known. */
const withArticle = (trade: string): string => TRADES.find((t) => t.id === trade)?.withArticle ?? t("job.aHandyman");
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
    case "JOB_REMINDER":
      return "calendar";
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
  if (work && (isOfferClosed(type) || type === "JOB_OPEN")) return "/work";
  return type === "MESSAGE" ? (work ? "/work/[id]/messages" : "/job/[id]/messages") : work ? "/work/[id]" : "/job/[id]";
}

const isOfferClosed = (type: string) => type === "OFFER_NOT_CHOSEN" || type === "OFFER_DECLINED";

/** The Work tab's "My offers" (`at` makes a later tap count too). */
export const offersParams = () => ({ view: "offers", at: String(Date.now()) });

/** The Work tab's open jobs: where a "new job is open" notice leads. */
export const availableParams = () => ({ view: "available", at: String(Date.now()) });

/** The Work tab's params for a notice or banner that opens it: open jobs for a new job, otherwise My offers. */
export const workParams = (type: string) => (type === "JOB_OPEN" ? availableParams() : offersParams());

/** The page a licence notice (and its live banner) opens: the handyman applications. */
export const LICENCE_PATH = "/handyman" as const;

/** What a licence notice says: the type and the trade only, never a reason, number or date. */
export function licenceNoticeTitle(type: string, trade: string): string {
  const x = tradeName(trade as Parameters<typeof tradeName>[0]).toLowerCase();
  switch (type as LicenceNoticeType) {
    case "APPROVED":
      return t("notify.licence.approved", { trade: x });
    case "REJECTED":
      return t("notify.licence.rejected", { trade: x });
    case "RENEWAL_APPROVED":
      return t("notify.licence.renewalApproved", { trade: x });
    case "RENEWAL_REJECTED":
      return t("notify.licence.renewalRejected", { trade: x });
    case "REMINDER_60":
    case "REMINDER_30":
    case "REMINDER_7":
      return t("notify.licence.expiresSoon", { trade: x });
    case "LAPSED":
      return t("notify.licence.lapsed", { trade: x });
    default:
      return t("notify.licence.updated", { trade: x });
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
