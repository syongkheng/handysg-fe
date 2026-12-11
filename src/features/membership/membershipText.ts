import { TIERS, type MemberRole, type MembershipSide, type Tier } from "@/api/membership";
import { t, tn } from "@/i18n";

/** Level 1 (Bronze) to 5 (Black+). */
export const tierLevel = (tier: Tier): number => TIERS.indexOf(tier) + 1;
export const TIER_COUNT = TIERS.length;

/** The tier's name. The same in every language: Bronze, Silver, Gold, Platinum, Black+. */
export const tierName = (tier: Tier): string => t(`membership.tier.${tier}`);

/** "Level 3 of 5": the tier is never shown by colour or shape alone. */
export const levelText = (tier: Tier): string => t("membership.level", { level: tierLevel(tier), total: TIER_COUNT });

export const roleLabel = (role: MemberRole): string => t(`membership.role.${role}`);

/** "the last 12 months": from the window the server counts over, so the words follow its setting. */
export function windowPhrase(windowDays: number): string {
  return windowDays >= 60 ? tn("membership.window.months", Math.round(windowDays / 30.4)) : tn("membership.window.days", windowDays);
}

/** "3 of 5 completed jobs to Gold, counted over the last 12 months", or the top-level line. */
export function progressText(side: MembershipSide): string {
  const window = windowPhrase(side.windowDays);
  if (!side.next) return t("membership.top", { window });
  const total = side.jobsCounted + side.next.jobsNeeded;
  return tn("membership.progress", total, { done: side.jobsCounted, tier: tierName(side.next.tier), window });
}

/** Share of the way to the next tier, 0 to 100 (100 at the top). */
export function progressPercent(side: MembershipSide): number {
  if (!side.next) return 100;
  const total = side.jobsCounted + side.next.jobsNeeded;
  return total <= 0 ? 0 : Math.max(0, Math.min(100, Math.round((side.jobsCounted / total) * 100)));
}

/**
 * The completed jobs a tier needs, when this app knows. The server sends the next tier's need (so its threshold is
 * jobs counted + jobs needed) and, if it ever sends them, all thresholds. Never a guess: undefined when unknown.
 */
export function thresholdOf(side: MembershipSide, tier: Tier): number | undefined {
  const row = side.ladder?.find((l) => l.tier === tier);
  if (row) return row.minJobs;
  const i = TIERS.indexOf(tier);
  if (i === 0) return 0;
  const sent = side.thresholds?.[i];
  if (typeof sent === "number") return sent;
  return side.next?.tier === tier ? side.jobsCounted + side.next.jobsNeeded : undefined;
}

/** A tier's planned commission in percent, only when the server sent it (handymen). Never applied. */
export const plannedCommissionOf = (side: MembershipSide, tier: Tier): number | undefined => side.ladder?.find((l) => l.tier === tier)?.plannedCommissionPercent ?? undefined;
