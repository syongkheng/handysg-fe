import type { IconName } from "@/components";
import { tradeName } from "@/features/jobs/jobFormat";
import type { TradeId } from "@/features/home/trades";
import { LICENCE_PATH, notificationIcon, notificationPath } from "@/features/notify/wording";
import type { EventSignal } from "./eventStream";

export interface BannerContent {
  title: string;
  /** "Plumber job", or none when the trade isn't known. */
  subtitle?: string;
  icon: IconName;
  /** The person has to answer: the warning look, as on the Active job panel. */
  needsYou: boolean;
  /** The page a tap opens, for the reader's side. */
  path: ReturnType<typeof notificationPath> | typeof LICENCE_PATH;
}

const TRADES: readonly string[] = ["PLUMBER", "ELECTRICIAN", "LOCKSMITH"];

/**
 * What the banner says for a signal, or undefined when it shouldn't show one. Generic on purpose: a
 * banner can be read over a shoulder, so it never carries message text, an address, a name, an
 * amount or any other detail: only what happened and the trade. A signal a newer server sends
 * that this app doesn't know shows nothing (the lists still refresh).
 */
export function bannerFor(
  signal: { kind: string; trade: string } & Partial<Pick<Extract<EventSignal, { side: unknown }>, "side" | "by">>,
): BannerContent | undefined {
  if (!signal.side) return licenceBanner(signal);
  const side = signal.side;
  const mine = side === "HANDYMAN";
  const base = (title: string, needsYou = false): BannerContent => ({
    title,
    subtitle: TRADES.includes(signal.trade)
      ? `${tradeName(signal.trade as TradeId)} job`
      : undefined,
    icon: notificationIcon(
      signal.kind as Parameters<typeof notificationIcon>[0],
    ),
    needsYou,
    path: notificationPath(signal.kind, side),
  });
  switch (signal.kind) {
    case "MESSAGE":
      return base("New message");
    case "ACCEPTED":
      return mine ? undefined : base("Handyman accepted your job");
    case "QUOTE_SENT":
      return mine ? undefined : base("Quote to approve", true);
    case "QUOTE_APPROVED":
      return mine ? base("Quote approved") : undefined;
    case "ON_THE_WAY":
      return mine ? undefined : base("On the way");
    case "ARRIVED":
      return mine ? undefined : base("Arrived");
    case "DONE":
      return mine ? undefined : base("Done: please confirm", true);
    case "TIME_PROPOSED":
      return base("New time proposed", true);
    case "OFFER_CHOSEN":
      return mine ? base("You were chosen") : undefined;
    case "OFFER_NOT_CHOSEN":
      return mine ? base("Another handyman was chosen") : undefined;
    case "OFFER_DECLINED":
      return mine ? base("Your offer was declined") : undefined;
    case "CONFIRMED":
      return base("Job completed");
    case "CANCELLED":
      return base("Job cancelled");
    default:
      return undefined;
  }
}

const LICENCE_BANNERS: Record<string, { title: string; icon: IconName; needsYou: boolean }> = {
  APPROVED: { title: "Licence approved", icon: "checkCircle", needsYou: false },
  RENEWAL_APPROVED: { title: "Licence renewal approved", icon: "checkCircle", needsYou: false },
  REJECTED: { title: "Licence not approved", icon: "close", needsYou: true },
  RENEWAL_REJECTED: { title: "Licence renewal not approved", icon: "close", needsYou: true },
  REMINDER_60: { title: "Licence expires soon", icon: "alert", needsYou: true },
  REMINDER_30: { title: "Licence expires soon", icon: "alert", needsYou: true },
  REMINDER_7: { title: "Licence expires soon", icon: "alert", needsYou: true },
  LAPSED: { title: "Licence expired", icon: "close", needsYou: true },
};

/** A licence signal: what happened and the trade, nothing else. An unknown kind shows nothing. */
function licenceBanner(signal: { kind: string; trade: string }): BannerContent | undefined {
  const b = LICENCE_BANNERS[signal.kind];
  if (!b) return undefined;
  return { ...b, subtitle: TRADES.includes(signal.trade) ? tradeName(signal.trade as TradeId) : undefined, path: LICENCE_PATH };
}
