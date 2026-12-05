import { env } from "@/config/env";
import { ApiError, CLIENT_ERROR } from "./ApiError";
import { api } from "./client";
import type { HandymanApplication, LicenceStatus } from "./handyman";

/** The most one list request returns (backend APPLICATION_LIST_LIMIT). */
export const APPLICATION_LIST_LIMIT = 50;
/** The backend's REJECT_REASON_MAX_LENGTH. */
export const REJECT_REASON_MAX_LENGTH = 500;

/** An application as an admin lists it, and as approve and reject answer (backend/src/admin). */
export interface AdminApplication extends Omit<HandymanApplication, "canReapply" | "realName" | "suspendReason"> {
  applicant: { id: string; username: string };
}

export type ProfileStatus = "PENDING_REVIEW" | "APPROVED" | "SUSPENDED";

export interface LicenceDocument {
  /** A path on the API that serves the file, with no log-in, until it expires. Never log it. */
  url: string;
  mime: string | null;
  /** Bytes. */
  size: number | null;
  expiresInSeconds: number;
}

/** One application opened for review. */
export interface AdminApplicationDetail extends AdminApplication {
  applicant: { id: string; username: string; email: string };
  /** The applicant's full name: only here, never in the list. Null on older applications. */
  realName: string | null;
  profileStatus: ProfileStatus | null;
  suspendedAt: string | null;
  suspendReason: string | null;
  document: LicenceDocument | null;
}

/** The backend's limits on a suspension reason. */
export const SUSPEND_REASON_MIN = 10;
export const SUSPEND_REASON_MAX = 500;

export interface SuspensionResult {
  userId: string;
  suspended: boolean;
  suspendedAt: string | null;
  suspendReason: string | null;
  /** Unstarted jobs this call put back to open. */
  releasedJobs: number;
  /** Unfinished jobs still assigned to them, for staff to close. */
  startedJobs: number;
}

/** What to send an applicant whose application has no full name: it can't be approved. */
export const NO_NAME_REASON = "Please apply again with your full name";

const path = (id: string) => `/admin/handyman/applications/${encodeURIComponent(id)}`;

/**
 * Reviewing handyman applications; admins only. The server records every list and detail fetch in
 * its audit log, so call these only when someone is looking: no polling, prefetching or counting.
 */
export const adminApi = {
  /** Up to APPLICATION_LIST_LIMIT: pending ones oldest first, others newest first. */
  applications: (status: LicenceStatus, token: string | null, signal?: AbortSignal) =>
    api.get<AdminApplication[]>(`/admin/handyman/applications?status=${status}`, { token, signal }),
  application: (id: string, token: string | null, signal?: AbortSignal) => api.get<AdminApplicationDetail>(path(id), { token, signal }),
  /**
   * A plumber or electrician is only approved with `nameMatchesLicence` (the admin's word that they checked)
   * and `expiresOn`, the licence's last valid day ("YYYY-MM-DD"). A locksmith takes neither.
   */
  approve: (id: string, token: string | null, nameMatchesLicence = false, expiresOn?: string) =>
    api.post<AdminApplication>(`${path(id)}/approve`, nameMatchesLicence || expiresOn ? { nameMatchesLicence, ...(expiresOn ? { expiresOn } : {}) } : undefined, { token }),
  reject: (id: string, reason: string, token: string | null) => api.post<AdminApplication>(`${path(id)}/reject`, { reason }, { token }),
  /** `userId` is an application's `applicant.id`. The handyman sees the reason. */
  suspend: (userId: string, reason: string, token: string | null) => api.post<SuspensionResult>(`/admin/handymen/${encodeURIComponent(userId)}/suspend`, { reason }, { token }),
  reinstate: (userId: string, token: string | null) => api.post<SuspensionResult>(`/admin/handymen/${encodeURIComponent(userId)}/reinstate`, undefined, { token }),
};

/** Where a document's link points: it's usually a path on our API, but a full web address is used as is. */
export function documentUrl(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `${env.apiUrl}${url.startsWith("/") ? url : `/${url}`}`;
}

/** The server has refused this person admin access, so whatever is on screen must go and nothing is retried. */
export function isAccessRefused(e: unknown): boolean {
  return e instanceof ApiError && e.httpStatus === 403;
}

export const REASON_MESSAGES = {
  mandatory: "Enter a reason.",
  length: `Keep the reason to ${REJECT_REASON_MAX_LENGTH} characters or fewer.`,
  other: "That reason can’t be used. Change it and try again.",
} as const;

/** Why the server turned down a rejection reason, or undefined if the failure isn't about the reason. */
export function reasonError(e: unknown): string | undefined {
  if (!(e instanceof ApiError) || e.fieldName !== "reason") return undefined;
  return e.typeOfError === "mandatory" || e.typeOfError === "length" ? REASON_MESSAGES[e.typeOfError] : REASON_MESSAGES.other;
}

/** A message for a failed admin call that's safe and useful to show as is. */
export function adminErrorMessage(e: unknown): string {
  if (!(e instanceof ApiError)) return "Something went wrong. Try again.";
  if (e.code === "forbidden_access") return "Your account doesn’t have admin access";
  if (e.code === "storage_unavailable") return "Licence files can’t be reached right now. Try again later.";
  if (e.code === "too_many_requests") return "Too many attempts. Please try again later.";
  if (e.code === CLIENT_ERROR.timeout) return "HandySG is taking too long to respond. Try again.";
  // Account suspended, "no longer pending", "profile is suspended" and the rest are written for people.
  return e.message;
}
