import { ApiError } from "./ApiError";
import { api } from "./client";

export const TIERS = ["BRONZE", "SILVER", "GOLD", "PLATINUM", "BLACK_PLUS"] as const;
export type Tier = (typeof TIERS)[number];
export type MemberRole = "CUSTOMER" | "HANDYMAN";

/** What a tier would bring one day. Never applied: the app takes no money. `active` is always false. */
export interface PlannedBenefits {
  active: false;
  status: "PLANNED";
  /** Handyman only, and only when the server sends it: the planned commission in percent. */
  commissionPercent?: number;
}

/** One side's membership as its owner sees it (backend/src/membership). Private: never shown to anyone else. */
export interface MembershipSide {
  role: MemberRole;
  tier: Tier;
  /** Tier since (Singapore time, ISO 8601). */
  since: string;
  jobsCounted: number;
  windowDays: number;
  /** The next tier and the completed jobs still needed; null at the top. */
  next: { tier: Tier; jobsNeeded: number } | null;
  /** If nothing more is completed: the tier it falls to, and the Singapore date it does. Both null when it won't. */
  dropsTo: Tier | null;
  dropsOn: string | null;
  plannedBenefits: PlannedBenefits;
  /** The five tiers in order: the jobs each needs for this role and, for handymen, the planned commission (not applied). Absent from an older server. */
  ladder?: { tier: Tier; minJobs: number; plannedCommissionPercent: number | null; /** Optional keys of benefits this level lists; only keys the app knows are shown (see `membershipBenefits.ts`). */ benefits?: string[] }[];
  /** Not sent: the jobs each tier needs, in tier order. Used only when `ladder` is absent. */
  thresholds?: number[];
  /** Singapore date the first level was reached (YYYY-MM-DD…). Absent from an older server. */
  memberSince?: string;
  /** The private member code (Black+ card). Absent from an older server. */
  memberCode?: string;
  /** Added by the app from the root `perksActive`; never sent on a side. */
  perksActive?: boolean;
}

export interface Membership {
  customer: MembershipSide | null;
  /** Null without a handyman profile. */
  handyman: MembershipSide | null;
  /** Whether the customer perks (priority matching and support) are live. Absent from an older server: treat as planned. */
  perksActive?: boolean;
}

export type MembershipNoticeType = "TIER_UP" | "TIER_DOWN_WARNING_30" | "TIER_DOWN_WARNING_7" | "TIER_DOWN";

/** Only the type, the side and the tier: never a count or a name. A newer server may send a type this app doesn't know. */
export interface MembershipNotice {
  id: string;
  type: MembershipNoticeType;
  role: MemberRole;
  tier: Tier;
  /** ISO 8601, Singapore time. */
  at: string;
  read: boolean;
}

/** The year recap: counts only, never names, amounts or other people. `eligible` is true only at the top level with perks active. */
export interface MembershipRecap {
  windowDays: number;
  eligible: boolean;
  jobsCompleted: number;
  tradesBreakdown: { PLUMBER?: number; ELECTRICIAN?: number; LOCKSMITH?: number };
  distinctHandymen: number;
  bookedAgainCount: number;
}

export interface MembershipNotices {
  unread: number;
  /** Newest first. */
  items: MembershipNotice[];
}

/** Any 404 means membership is off (404 "membership_disabled") or the server is older: nothing to show. */
const whenOff = (e: unknown): null => {
  if (e instanceof ApiError && e.httpStatus === 404) return null;
  throw e;
};

/** Membership tiers (flag `membership.enabled`). Every call needs the access token. */
export const membershipApi = {
  /** Null when the server has membership off (or is older). */
  get: (token: string | null, signal?: AbortSignal) => api.get<Membership>("/membership", { token, signal }).catch(whenOff),
  /** Null when membership is off or the server is older (404). */
  recap: (token: string | null, signal?: AbortSignal) => api.get<MembershipRecap>("/membership/recap", { token, signal }).catch(whenOff),
  notices: (token: string | null, signal?: AbortSignal) => api.get<MembershipNotices>("/membership/notices", { token, signal }).catch(whenOff),
  /** Without ids, all of them. */
  markRead: (ids: string[] | undefined, token: string | null) => api.post<{ unread: number }>("/membership/notices/read", ids ? { ids } : {}, { token }),
};
