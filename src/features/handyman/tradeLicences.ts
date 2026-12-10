import type { HandymanApplication } from "@/api/handyman";
import { TRADES, type TradeId } from "@/features/home/trades.en";

/** A trade's licence: the application itself, and the renewal row beside it while one is under review or was rejected. */
export interface TradeLicence {
  trade: TradeId;
  /** The first application (APPROVED, EXPIRED, PENDING or REJECTED). Undefined only if the server sent a renewal with no licence. */
  main?: HandymanApplication;
  renewal?: HandymanApplication;
}

/** An older server sends no `renewal`: then every row is a first application. */
export const isRenewal = (a: Pick<HandymanApplication, "renewal">): boolean => a.renewal === true;

/** One row per trade: the licence itself, never its renewal. This is what status, gating and "already applied" read. */
export function licenceRows(applications: readonly HandymanApplication[]): HandymanApplication[] {
  return applications.filter((a) => !isRenewal(a));
}

/** The licence of one trade (not its renewal). */
export function licenceOf(applications: readonly HandymanApplication[], trade: TradeId): HandymanApplication | undefined {
  return applications.find((a) => a.trade === trade && !isRenewal(a));
}

/** The renewal row of one trade, if there is one. */
export function renewalOf(applications: readonly HandymanApplication[], trade: TradeId): HandymanApplication | undefined {
  return applications.find((a) => a.trade === trade && isRenewal(a));
}

/** Applications grouped per trade, in the order of TRADES; trades with nothing are left out. */
export function groupByTrade(applications: readonly HandymanApplication[]): TradeLicence[] {
  return TRADES.flatMap((t) => {
    const main = licenceOf(applications, t.id);
    const renewal = renewalOf(applications, t.id);
    return main || renewal ? [{ trade: t.id, main, renewal }] : [];
  });
}
