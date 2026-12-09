import type { IconName } from "@/components";
import { tradeName } from "@/features/jobs/jobFormat";
import type { TradeId } from "@/features/home/trades";
import { notificationIcon, notificationPath } from "@/features/notify/wording";
import type { EventSignal } from "./eventStream";

export interface BannerContent {
  title: string;
  /** "Plumber job", or none when the trade isn't known. */
  subtitle?: string;
  icon: IconName;
  /** The person has to answer: the warning look, as on the Active job panel. */
  needsYou: boolean;
  /** The page a tap opens, for the reader's side. */
  path: ReturnType<typeof notificationPath>;
}

const TRADES: readonly string[] = ["PLUMBER", "ELECTRICIAN", "LOCKSMITH"];

/**
 * What the banner says for a signal, or undefined when it shouldn't show one. Generic on purpose: a
 * banner can be read over a shoulder, so it never carries message text, an address, a name, an
 * amount or any other detail: only what happened and the trade. A signal a newer server sends
 * that this app doesn't know shows nothing (the lists still refresh).
 */
export function bannerFor(
  signal: Pick<EventSignal, "kind" | "side" | "by" | "trade">,
): BannerContent | undefined {
  const mine = signal.side === "HANDYMAN";
  const base = (title: string, needsYou = false): BannerContent => ({
    title,
    subtitle: TRADES.includes(signal.trade)
      ? `${tradeName(signal.trade as TradeId)} job`
      : undefined,
    icon: notificationIcon(
      signal.kind as Parameters<typeof notificationIcon>[0],
    ),
    needsYou,
    path: notificationPath(signal.kind, signal.side),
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
    case "CONFIRMED":
      return base("Job completed");
    case "CANCELLED":
      return base("Job cancelled");
    default:
      return undefined;
  }
}
