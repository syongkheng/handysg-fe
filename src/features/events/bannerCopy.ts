import { t } from "@/i18n";
import type { IconName } from "@/components";
import { tradeName } from "@/features/jobs/jobFormat";
import type { TradeId } from "@/features/home/trades";
import { LICENCE_PATH, noticeParams, notificationIcon, notificationPath, notificationTitle } from "@/features/notify/wording";
import type { EventSignal, MembershipSignal, SupportSignal } from "./eventStream";

/** The page a membership notice (and its live banner) opens. */
export const MEMBERSHIP_PATH = "/membership" as const;

/** The page a support notice (and its live banner) opens: the request, by its id. */
export const SUPPORT_PATH = "/support/[id]" as const;

/** A customer's chat with one offeror, before anyone is chosen. */
export const OFFER_CHAT_PATH = "/job/[id]/offers/[offerId]" as const;

export interface BannerContent {
  title: string;
  /** "Plumber job", or none when the trade isn't known. */
  subtitle?: string;
  icon: IconName;
  /** The person has to answer: the warning look, as on the Active job panel. */
  needsYou: boolean;
  /** The page a tap opens, for the reader's side. */
  path: ReturnType<typeof notificationPath> | typeof LICENCE_PATH | typeof OFFER_CHAT_PATH | typeof MEMBERSHIP_PATH | typeof SUPPORT_PATH;
  /** Page params beyond the job's id: the offer to open, or `to: "offers"` to scroll the job to its offers. */
  params?: Record<string, string>;
}

const TRADES: readonly string[] = ["PLUMBER", "ELECTRICIAN", "LOCKSMITH"];

/**
 * What the banner says for a signal, or undefined when it shouldn't show one. Generic on purpose: a
 * banner can be read over a shoulder, so it never carries message text, an address, a name, an
 * amount or any other detail: only what happened and the trade. A signal a newer server sends
 * that this app doesn't know shows nothing (the lists still refresh).
 */
export function bannerFor(
  signal: { kind: string; trade: string } & Partial<Pick<Extract<EventSignal, { jobId: unknown }>, "side" | "by" | "offerId">>,
): BannerContent | undefined {
  if (!signal.side) return licenceBanner(signal);
  const side = signal.side;
  const mine = side === "HANDYMAN";
  const base = (title: string, needsYou = false, params?: Record<string, string>): BannerContent => ({
    title,
    subtitle: TRADES.includes(signal.trade)
      ? t("jobs.jobOfTrade", { trade: tradeName(signal.trade as TradeId) })
      : undefined,
    icon: notificationIcon(
      signal.kind as Parameters<typeof notificationIcon>[0],
    ),
    needsYou,
    path: notificationPath(signal.kind, side),
    ...(params ? { params } : {}),
  });
  switch (signal.kind) {
    case "MESSAGE":
      // Before anyone is chosen the customer's messages belong to one offer: that chat opens.
      if (!mine && signal.offerId) return { ...base(t("notify.banner.newMessage")), path: OFFER_CHAT_PATH, params: { offerId: signal.offerId } };
      return base(t("notify.banner.newMessage"));
    case "OFFER_MADE":
    case "OFFER_QUOTED":
      return mine ? undefined : base(notificationTitle({ type: signal.kind as "OFFER_MADE", side, by: "HANDYMAN", reasonCode: null, trade: signal.trade as TradeId }), true, noticeParams(signal.kind) as Record<string, string>);
    case "ACCEPTED":
      return mine ? undefined : base(t("notify.banner.accepted"));
    case "QUOTE_SENT":
      return mine ? undefined : base(t("notify.banner.quoteToApprove"), true);
    case "QUOTE_APPROVED":
      return mine ? base(t("notify.banner.quoteApproved")) : undefined;
    case "ON_THE_WAY":
      return mine ? undefined : base(t("notify.banner.onTheWay"));
    case "ARRIVED":
      return mine ? undefined : base(t("notify.banner.arrived"));
    case "DONE":
      return mine ? undefined : base(t("notify.banner.doneConfirm"), true);
    // Reminders from the system, for the customer only.
    case "DONE_NUDGE":
      return mine ? undefined : base(t("notify.banner.doneNudge"), true);
    case "RATE_NUDGE":
      return mine ? undefined : base(t("notify.banner.rate"), false, noticeParams(signal.kind) as Record<string, string>);
    // A job a customer asked for this handyman on (or any new one): content-free, opens Work > open jobs.
    case "JOB_OPEN":
      return mine ? base(t("notify.banner.jobOpen")) : undefined;
    // The day before a scheduled job, to both sides: content-free, the trade only.
    case "JOB_REMINDER":
      return base(mine ? t("notify.jobReminder.mine") : t("notify.jobReminder.cust"));
    case "TIME_PROPOSED":
      return base(t("notify.banner.timeProposed"), true);
    case "OFFER_CHOSEN":
      return mine ? base(t("notify.banner.chosen")) : undefined;
    case "OFFER_NOT_CHOSEN":
      return mine ? base(t("notify.banner.notChosen")) : undefined;
    case "OFFER_DECLINED":
      return mine ? base(t("notify.banner.declined")) : undefined;
    case "CONFIRMED":
      return base(t("notify.banner.completed"));
    case "CANCELLED":
      return base(t("notify.banner.cancelled"));
    default:
      return undefined;
  }
}

const LICENCE_BANNERS: Record<string, { title: () => string; icon: IconName; needsYou: boolean }> = {
  APPROVED: { title: () => t("notify.banner.licenceApproved"), icon: "checkCircle", needsYou: false },
  RENEWAL_APPROVED: { title: () => t("notify.banner.licenceRenewalApproved"), icon: "checkCircle", needsYou: false },
  REJECTED: { title: () => t("notify.banner.licenceRejected"), icon: "close", needsYou: true },
  RENEWAL_REJECTED: { title: () => t("notify.banner.licenceRenewalRejected"), icon: "close", needsYou: true },
  REMINDER_60: { title: () => t("notify.banner.licenceExpiresSoon"), icon: "alert", needsYou: true },
  REMINDER_30: { title: () => t("notify.banner.licenceExpiresSoon"), icon: "alert", needsYou: true },
  REMINDER_7: { title: () => t("notify.banner.licenceExpiresSoon"), icon: "alert", needsYou: true },
  LAPSED: { title: () => t("notify.banner.licenceExpired"), icon: "close", needsYou: true },
};

/** A licence signal: what happened and the trade, nothing else. An unknown kind shows nothing. */
function licenceBanner(signal: { kind: string; trade: string }): BannerContent | undefined {
  const b = LICENCE_BANNERS[signal.kind];
  if (!b) return undefined;
  return { title: b.title(), icon: b.icon, needsYou: b.needsYou, subtitle: TRADES.includes(signal.trade) ? tradeName(signal.trade as TradeId) : undefined, path: LICENCE_PATH };
}

/**
 * A membership signal: that the level changed, or may change soon, and nothing else (no tier, count or date). Tapping opens
 * Membership. A kind this app doesn't know shows nothing.
 */
export function membershipBanner(signal: Pick<MembershipSignal, "kind" | "role">): BannerContent | undefined {
  switch (signal.kind) {
    case "TIER_UP":
    case "TIER_DOWN":
      return { title: t("membership.banner.changed"), icon: "activity", needsYou: false, path: MEMBERSHIP_PATH };
    case "TIER_DOWN_WARNING_30":
    case "TIER_DOWN_WARNING_7":
      return { title: t("membership.banner.maySoon"), icon: "alert", needsYou: true, path: MEMBERSHIP_PATH };
    default:
      return undefined;
  }
}

/**
 * A support signal: that staff replied or closed a request, and nothing else (no text, category or job). Tapping opens that
 * request. A kind this app doesn't know shows nothing.
 */
export function supportBanner(signal: Pick<SupportSignal, "kind" | "requestId">): BannerContent | undefined {
  const params = { id: signal.requestId };
  switch (signal.kind) {
    case "SUPPORT_REPLY":
      return { title: t("support.banner.reply"), icon: "message", needsYou: true, path: SUPPORT_PATH, params };
    case "SUPPORT_CLOSED":
      return { title: t("support.banner.closed"), icon: "checkCircle", needsYou: false, path: SUPPORT_PATH, params };
    default:
      return undefined;
  }
}
