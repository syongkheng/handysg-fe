import { api } from "./client";
import type { Rating } from "./jobs";
import type { TradeId } from "@/features/home/trades";

export type LicenceStatus = "PENDING" | "APPROVED" | "REJECTED" | "EXPIRED";
/** PUB for plumbers, EMA for electricians; locksmiths need none. */
export type LicenceType = "PUB" | "EMA" | "NONE";

/** The signed-in user's application for one trade (backend/src/handyman). */
export interface HandymanApplication {
  id: string;
  trade: TradeId;
  licenceType: LicenceType;
  licenceNo: string | null;
  /** The applicant's full name. Null on applications made before it was asked for. */
  realName: string | null;
  status: LicenceStatus;
  /** ISO 8601, Singapore time. */
  createdAt: string;
  hasDocument: boolean;
  /** The licence's last valid day, "YYYY-MM-DD" in Singapore. Null for locksmiths, unreviewed ones and old approvals, which don't expire. */
  expiresOn: string | null;
  /** The reviewer's reason. Null unless status is REJECTED. */
  rejectReason: string | null;
  /** ISO 8601, Singapore time. Null until reviewed. */
  reviewedAt: string | null;
  /** True after REJECTED or EXPIRED, unless the handyman profile is suspended. */
  canReapply: boolean;
  /** The whole handyman profile is suspended by staff (the same on every application). */
  suspended: boolean;
  /** The reason staff gave, which the handyman sees. */
  suspendReason: string | null;
  /** Working days HandySG aims to review within (`licence.review_working_days`). Absent on an older server. */
  expectedReviewDays?: number;
  /** True on the second row a renewal makes for a trade (PENDING or REJECTED). Absent on an older server: false. */
  renewal?: boolean;
  /** On the APPROVED row only inside the renewal window (60 days before expiry) and with no renewal pending. Absent: false. */
  canRenew?: boolean;
  /** A renewal of this licence is under review (on the APPROVED row, or the EXPIRED one). Absent: false. */
  renewalPending?: boolean;
}

/** One finished job (the customer confirmed it) in the handyman's earnings: quoted amounts only, nothing about the customer. */
export interface EarningsItem {
  jobId: string;
  trade: TradeId;
  /** ISO 8601, Singapore time. */
  completedAt: string;
  totalCents: number;
  callOutFeeCents: number;
  labourCents: number;
  partsCents: number;
}

/** `GET /handyman/earnings`: the quoted totals of COMPLETED jobs. Weeks start on Monday, in Singapore. 403 while suspended. */
export interface Earnings {
  currency: "SGD";
  thisWeekCents: number;
  thisMonthCents: number;
  allTimeCents: number;
  jobsThisWeek: number;
  jobsThisMonth: number;
  jobsTotal: number;
  /** Newest first, at most 50. */
  items: EarningsItem[];
}

/** `GET /handyman/summary`: the handyman's own numbers. 403 while suspended. */
export interface HandymanSummary {
  jobsCompleted: number;
  rating: Rating;
  licences: { trade: TradeId; status: LicenceStatus; expiresOn: string | null }[];
}

/** `realName` is the applicant's full name, asked for in every trade. */
export type ApplyInput =
  /** Locksmiths have no licence to number or show: the API refuses either. */
  | { trade: "LOCKSMITH"; realName: string }
  /** `licenceFile` is one JPG, PNG or PDF: an expo-file-system File on iOS and Android, the picker's File on web. */
  | { trade: "PLUMBER" | "ELECTRICIAN"; realName: string; licenceNo: string; licenceFile: Blob };

function applyBody(input: ApplyInput): FormData | { trade: "LOCKSMITH"; realName: string } {
  if (input.trade === "LOCKSMITH") return { trade: input.trade, realName: input.realName };
  const form = new FormData();
  form.append("trade", input.trade);
  form.append("realName", input.realName);
  form.append("licenceNo", input.licenceNo);
  // The file object itself: the global fetch (expo/fetch) rejects React Native's { uri, name, type } parts.
  form.append("licenceFile", input.licenceFile);
  return form;
}

/** Applying to be a handyman. Every call needs the access token. */
export const handymanApi = {
  /** One per trade applied for, plus a second `renewal` row while a licence is being renewed (or the renewal was rejected); empty if the user has never applied. */
  applications: (token: string | null, signal?: AbortSignal) => api.get<HandymanApplication[]>("/handyman/applications", { token, signal }),
  /** What finished jobs earned, by their quoted amounts. Handymen only. */
  earnings: (token: string | null, signal?: AbortSignal) => api.get<Earnings>("/handyman/earnings", { token, signal }),
  /** Jobs finished, own rating and licences. Handymen only. */
  summary: (token: string | null, signal?: AbortSignal) => api.get<HandymanSummary>("/handyman/summary", { token, signal }),
  /** One trade, or a renewal of an approved licence (same form and endpoint). Customer accounts only. 409 while that trade is pending or approved (outside the renewal window), or if suspended. */
  apply: (input: ApplyInput, token: string | null) => api.post<HandymanApplication>("/handyman/application", applyBody(input), { token }),
};
