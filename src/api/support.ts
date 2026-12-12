import { ApiError } from "./ApiError";
import { api } from "./client";

export const SUPPORT_CATEGORIES = ["PAYMENT_RECORD", "ACCOUNT", "HOW_DO_I", "FEEDBACK", "OTHER"] as const;
export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number];
export type SupportStatus = "OPEN" | "REPLIED" | "CLOSED";
/** The key of the fixed wording the app renders ("Don't include passwords, ID numbers or your address"). The server never sends the words. */
export const WARNING_KEY = "SUPPORT_NO_SENSITIVE_V1";
/** Used when the server doesn't send a limit. */
export const DEFAULT_MAX_TEXT = 2000;

/** What the app needs to word the screen. `aimWorkingDays` is an aim, never a promise. */
export interface SupportOptions {
  categories: SupportCategory[];
  aimWorkingDays: number;
  maxTextLength: number;
  warningKey: string;
}

/** One request as its owner sees it (backend/src/support). Staff are never named. */
export interface SupportRequest {
  id: string;
  category: SupportCategory;
  status: SupportStatus;
  /** The user's own job it is about, if they named one. */
  jobId: string | null;
  /** ISO 8601, Singapore time. */
  createdAt: string;
  lastStaffReplyAt: string | null;
  closedAt: string | null;
  closedBy: "SELF" | "STAFF" | null;
}

export interface SupportMessage {
  id: string;
  author: "USER" | "STAFF";
  mine: boolean;
  body: string;
  at: string;
}

export interface SupportThread {
  request: SupportRequest;
  messages: SupportMessage[];
  warningKey: string;
}

/** Only the type and the request: never text. A newer server may send a type this app doesn't know. */
export interface SupportNotice {
  id: string;
  type: "SUPPORT_REPLY" | "SUPPORT_CLOSED" | string;
  requestId: string;
  at: string;
  read: boolean;
}

export interface SupportNotices {
  unread: number;
  items: SupportNotice[];
}

/** Any 404 means support is off (404 "support_disabled") or the server is older: nothing to show. */
const whenOff = (e: unknown): null => {
  if (e instanceof ApiError && e.httpStatus === 404) return null;
  throw e;
};

const enc = encodeURIComponent;

/** Contact support (flag `support.enabled`). Every call needs the access token. */
export const supportApi = {
  /** Null when the server has support off (or is older). This is how the app detects the feature. */
  options: (token: string | null, signal?: AbortSignal) => api.get<SupportOptions>("/support/options", { token, signal }).catch(whenOff),
  /** Newest first, no text. */
  list: (token: string | null, signal?: AbortSignal) => api.get<SupportRequest[]>("/support", { token, signal }),
  get: (id: string, token: string | null, signal?: AbortSignal) => api.get<SupportThread>(`/support/${enc(id)}`, { token, signal }),
  /** 409 `too_many_open_requests`. The job, if named, must be the person's own (else 404). */
  create: (body: { category: SupportCategory; jobId?: string; text: string }, token: string | null) => api.post<SupportThread>("/support", body, { token }),
  /** A follow-up: a replied request opens again. 409 `support_closed`. */
  send: (id: string, text: string, token: string | null) => api.post<SupportThread>(`/support/${enc(id)}/messages`, { text }, { token }),
  /** Closing twice is fine (200). */
  close: (id: string, token: string | null) => api.post<SupportThread>(`/support/${enc(id)}/close`, undefined, { token }),
  notices: (token: string | null, signal?: AbortSignal) => api.get<SupportNotices>("/support/notices", { token, signal }).catch(whenOff),
  /** Without ids, all of them. */
  markRead: (ids: string[] | undefined, token: string | null) => api.post<{ unread: number }>("/support/notices/read", ids ? { ids } : {}, { token }),
};
