import { TIERS, type MemberRole, MembershipSide, Tier } from "@/api/membership";
import { t } from "@/i18n";
import { plannedCommissionOf, tierLevel, tierName } from "./membershipText";

/** One line under a level on the roadmap. `planned` lines always carry the "Planned, not active yet" chip. */
export interface Benefit {
  id: string;
  text: string;
  planned: boolean;
  /** Live now (the server says so): shown with an "Active" chip instead of the planned one. */
  active?: boolean;
  /** Short enough for the level's card; the rest show only in the detail panel. */
  onCard: boolean;
}

/**
 * HOW TO ADD A REAL BENEFIT LATER, without touching any layout:
 *  1. add its text to `messages/membership.ts` in all four languages;
 *  2. register its key here (`KNOWN_BENEFITS`, e.g. `{ priority_help: () => t("membership.benefit.priorityHelp") }`);
 *  3. list the key for the role and tier in `LEVEL_BENEFITS`, or let the server send it in that tier's `benefits` list on the
 *     ladder. Keys the app does not know are ignored; a server list that is absent changes nothing.
 * Everything listed here or by the server is shown as PLANNED unless the server says the perks are live (`perksActive`), then
 * as "Active". Never invent a percentage, amount, coupon or perk: only keys the server sends (or this file lists) appear.
 */
export const KNOWN_BENEFITS: Record<string, (role: MemberRole) => string> = {
  PRIORITY_MATCHING: () => t("membership.benefit.priorityMatching"),
  PRIORITY_SUPPORT: () => t("membership.benefit.prioritySupport"),
  TIER_PROTECTION: (role) => t("membership.benefit.tierProtection", { tier: tierName("BLACK_PLUS", role) }),
  MEMBER_CARD: () => t("membership.benefit.memberCard"),
  YEAR_RECAP: () => t("membership.benefit.yearRecap"),
};
export const LEVEL_BENEFITS: Partial<Record<MemberRole, Partial<Record<Tier, string[]>>>> = {};

type Known = Record<string, (role: MemberRole) => string>;
type PerLevel = Partial<Record<MemberRole, Partial<Record<Tier, string[]>>>>;

/**
 * The true lines for a level, in order: the level itself (recognition); for a handyman the planned commission when the API
 * sent it (never applied); for a customer one honest line that coupons and discounts are planned, undecided; then any
 * configured or server-listed benefits the app knows.
 */
export function benefitsFor(side: MembershipSide, tier: Tier, known: Known = KNOWN_BENEFITS, perLevel: PerLevel = LEVEL_BENEFITS): Benefit[] {
  const out: Benefit[] = [{ id: "recognition", text: t("membership.rm.recognition"), planned: false, onCard: true }];
  if (side.role === "HANDYMAN") {
    const percent = plannedCommissionOf(side, tier) ?? (tier === side.tier ? side.plannedBenefits.commissionPercent : undefined);
    if (typeof percent === "number") out.push({ id: "commission", text: t("membership.ladderCommission", { percent: String(percent) }), planned: true, onCard: true });
  }
  // Cumulative: a level keeps what the levels below it list, whatever the server repeats.
  const upTo = TIERS.slice(0, tierLevel(tier));
  const ladder = Array.isArray(side.ladder) ? side.ladder : [];
  const listed = (v: unknown): string[] => (Array.isArray(v) ? v.filter((k): k is string => typeof k === "string") : []);
  const keys = upTo.flatMap((lower) => [...listed(perLevel[side.role]?.[lower]), ...listed(ladder.find((l) => l?.tier === lower)?.benefits)]);
  const live = side.perksActive === true;
  for (const key of new Set(keys)) {
    // Own keys only: "constructor", "toString" or "__proto__" from a server are not benefits.
    const message = Object.prototype.hasOwnProperty.call(known, key) ? known[key] : undefined;
    if (typeof message === "function") out.push({ id: key, text: message(side.role), planned: !live, active: live, onCard: true });
  }
  // Coupons and discounts stay undecided, so this line stays planned next to any real perk.
  if (side.role === "CUSTOMER") out.push({ id: "customer-planned", text: t("membership.rm.customerPlanned"), planned: true, onCard: false });
  return out;
}
