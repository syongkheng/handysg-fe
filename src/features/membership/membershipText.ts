import { TIERS, type MemberRole, type MembershipSide, type Tier } from "@/api/membership";
import { t, tn } from "@/i18n";

/** Level 1 (Bronze) to 5 (Black+). */
export const tierLevel = (tier: Tier): number => TIERS.indexOf(tier) + 1;
export const TIER_COUNT = TIERS.length;

/** The tier's name. The same in every language: Bronze, Silver, Gold, Platinum, Black+. */
/**
 * The level's name. A handyman's levels have their own names (Junior Handyman … Distinguished Handyman) so they never clash with
 * a customer's Bronze … Black+; the keys stay the same. `compact` is the short form for chips and tight lists ("Master"); the full
 * form is for headings, sentences and notices. A tier this app doesn't know is shown as it came.
 */
export function tierName(tier: Tier, role: MemberRole = "CUSTOMER", compact = false): string {
  if (!TIERS.includes(tier)) return String(tier);
  if (role === "HANDYMAN") return t(`membership.${compact ? "tierHShort" : "tierH"}.${tier}` as "membership.tierH.GOLD");
  return t(`membership.tier.${tier}`);
}

/** "Level 3 of 5": the tier is never shown by colour or shape alone. */
export const levelText = (tier: Tier): string => t("membership.level", { level: tierLevel(tier), total: TIER_COUNT });

export const roleLabel = (role: MemberRole): string => t(`membership.role.${role}`);

/** "Dec 2027" (month and year only) in the user's language from a Singapore date string ("2027-12-03" or an ISO time); read from the text, never through a Date, so no time zone can move it. */
export function memberSinceText(iso: string): string | undefined {
  const m = /^(\d{4})-(\d{2})/.exec(iso);
  const n = m ? Number(m[2]) : 0;
  if (!m || n < 1 || n > 12) return undefined;
  return t("membership.card.monthYear", { month: t(`job.date.month.${n}` as "job.date.month.1"), year: m[1] });
}

/** The code with a space between characters, so a screen reader says each one rather than trying to read a word. */
export const spelled = (code: string): string => code.split("").join(" ");

/** "the last 12 months": from the window the server counts over, so the words follow its setting. */
export function windowPhrase(windowDays: number): string {
  return windowDays >= 60 ? tn("membership.window.months", Math.round(windowDays / 30.4)) : tn("membership.window.days", windowDays);
}

/** "3 of 5 completed jobs to Gold, counted over the last 12 months", or the top-level line. */
export function progressText(side: MembershipSide): string {
  const window = windowPhrase(side.windowDays);
  if (!side.next) return t("membership.top", { window });
  const total = side.jobsCounted + side.next.jobsNeeded;
  return tn("membership.progress", total, { done: side.jobsCounted, tier: tierName(side.next.tier, side.role), window });
}

/** Completed jobs the next tier needs in all (done plus still needed); 0 at the top. */
export const totalJobs = (side: MembershipSide): number => (side.next ? side.jobsCounted + side.next.jobsNeeded : 0);

/** Share of the way to the next tier, 0 to 100 (100 at the top). */
export function progressPercent(side: MembershipSide): number {
  if (!side.next) return 100;
  const total = totalJobs(side);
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

export type MilestoneId = "first" | "SILVER" | "GOLD" | "PLATINUM" | "top";
export interface Milestone {
  id: MilestoneId;
  earned: boolean;
  /** The tier it is about (the tier's emblem is drawn); none for "first job". */
  tier?: Tier;
  title: string;
  /** How to earn it, only for one not earned yet. */
  how?: string;
}

/**
 * The milestones, from facts the API sends and nothing else: a first completed job (a job counted, or any level above
 * the first), each level from Silver up, and the top level. Earned is lit; the rest say how to earn them in words,
 * with the jobs a level needs only when the server told us.
 */
export function milestonesOf(side: MembershipSide): Milestone[] {
  const here = tierLevel(side.tier);
  const reach = (tier: "SILVER" | "GOLD" | "PLATINUM"): Milestone => {
    const need = thresholdOf(side, tier);
    return {
      id: tier,
      tier,
      earned: here >= tierLevel(tier),
      title: t("membership.ms.reached", { tier: tierName(tier, side.role, true) }),
      how: need === undefined ? t("membership.ms.reachedHow", { tier: tierName(tier, side.role) }) : tn("membership.ms.reachedJobs", need, { tier: tierName(tier, side.role) }),
    };
  };
  const out: Milestone[] = [
    { id: "first", earned: side.jobsCounted >= 1 || here >= 2, title: t("membership.ms.first"), how: t("membership.ms.firstHow") },
    reach("SILVER"),
    reach("GOLD"),
    reach("PLATINUM"),
    { id: "top", tier: "BLACK_PLUS", earned: here >= TIER_COUNT, title: t("membership.ms.top"), how: t("membership.ms.topHow", { tier: tierName("BLACK_PLUS", side.role) }) },
  ];
  return out.map((m) => (m.earned ? { ...m, how: undefined } : m));
}
