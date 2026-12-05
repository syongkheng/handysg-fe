import { api } from "./client";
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
  /** One per trade applied for; empty if the user has never applied. */
  applications: (token: string | null, signal?: AbortSignal) => api.get<HandymanApplication[]>("/handyman/applications", { token, signal }),
  /** One trade. Customer accounts only. 409 while that trade is pending or approved, or if suspended. */
  apply: (input: ApplyInput, token: string | null) => api.post<HandymanApplication>("/handyman/application", applyBody(input), { token }),
};
