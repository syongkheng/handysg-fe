import { api } from "./client";
import type { JobEventType, JobParty } from "./jobs";
import type { JobSide } from "@/features/jobs/jobFormat";
import type { TradeId } from "@/features/home/trades";

/** Something that happened on one of my jobs. The app writes the words. */
export interface JobNotification {
  kind: "JOB";
  id: string;
  /** A newer server may send a type this app doesn't know. */
  type: Exclude<JobEventType, "PASSED"> | "MESSAGE" | "OFFER_CHOSEN" | "OFFER_NOT_CHOSEN" | "OFFER_DECLINED" | "OFFER_MADE" | "OFFER_QUOTED" | "DONE_NUDGE" | "RATE_NUDGE" | "JOB_OPEN" | "JOB_REMINDER";
  jobId: string;
  trade: TradeId;
  /** Which side of the job I'm on: decides which job page it opens. */
  side: JobSide;
  by: JobParty;
  reasonCode: string | null;
  /** ISO 8601, Singapore time. */
  at: string;
  read: boolean;
}

export type LicenceNoticeType = "REMINDER_60" | "REMINDER_30" | "REMINDER_7" | "LAPSED" | "APPROVED" | "REJECTED" | "RENEWAL_APPROVED" | "RENEWAL_REJECTED";

/** Something about one of my licences: only the type and the trade, never a reason, number or date. */
export interface LicenceNotification {
  kind: "LICENCE";
  id: string;
  /** A newer server may send a type this app doesn't know. */
  type: LicenceNoticeType;
  trade: TradeId;
  /** ISO 8601, Singapore time. */
  at: string;
  read: boolean;
}

export type Notification = JobNotification | LicenceNotification;

export interface Notifications {
  unread: number;
  /** Newest first. */
  items: Notification[];
}

/** An older server sends no `kind`: every item it sends is a job one. */
export const withKind = (n: Omit<JobNotification, "kind"> & { kind?: "JOB" } | LicenceNotification): Notification => (n.kind === "LICENCE" ? n : { ...n, kind: "JOB" });

/** Always asks for licence notices too, so they count in `unread` and arrive in the list. */
const WITH_LICENCE = "?include=licence";

export const notificationsApi = {
  list: (token: string | null, signal?: AbortSignal) =>
    api.get<{ unread: number; items: Parameters<typeof withKind>[0][] }>(`/notifications${WITH_LICENCE}`, { token, signal }).then((r) => ({ unread: r.unread, items: r.items.map(withKind) })),
  /** Without ids, all of them. */
  markRead: (ids: string[] | undefined, token: string | null) => api.post<{ unread: number }>(`/notifications/read${WITH_LICENCE}`, ids ? { ids } : {}, { token }),
};
