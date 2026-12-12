import { api } from "./client";
import type { SupportCategory, SupportMessage, SupportStatus } from "./support";

/** The most one staff list returns. */
export const ADMIN_SUPPORT_LIST_LIMIT = 50;
/** Used for the reply counter; the server checks its own limit. */
export const ADMIN_SUPPORT_TEXT_MAX = 2000;

/** One support request as staff list it. Only a username and a role of who asked: never an email, name, address or tier. */
export interface AdminSupportItem {
  id: string;
  category: SupportCategory;
  status: SupportStatus;
  /** Null once their account is deleted. */
  user: { id: string; username: string } | null;
  userRole: "CUSTOMER" | "HANDYMAN";
  jobId: string | null;
  jobTrade: string | null;
  createdAt: string;
  waitingSince: string;
  /** Waiting longer than the server's limit. */
  aged: boolean;
  /** Only ever a yes or no; staff never see why. */
  priority: boolean;
  lastStaffReplyAt: string | null;
  closedAt: string | null;
  closedBy: "SELF" | "STAFF" | null;
}

export interface AdminSupportDetail extends AdminSupportItem {
  messages: SupportMessage[];
}

const one = (id: string) => `/admin/support/${encodeURIComponent(id)}`;

/** Support requests for staff. Every look is audited: no polling or prefetching. */
export const adminSupportApi = {
  list: (status: SupportStatus, token: string | null, signal?: AbortSignal) => api.get<{ warningKey: string; items: AdminSupportItem[] }>(`/admin/support?status=${status}`, { token, signal }),
  get: (id: string, token: string | null, signal?: AbortSignal) => api.get<AdminSupportDetail>(one(id), { token, signal }),
  /** 409 `support_closed`. */
  reply: (id: string, text: string, token: string | null) => api.post<AdminSupportDetail>(`${one(id)}/reply`, { text }, { token }),
  close: (id: string, token: string | null) => api.post<AdminSupportDetail>(`${one(id)}/close`, undefined, { token }),
};
