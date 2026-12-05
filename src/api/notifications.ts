import { api } from "./client";
import type { JobEventType, JobParty } from "./jobs";
import type { JobSide } from "@/features/jobs/jobFormat";
import type { TradeId } from "@/features/home/trades";

/** Something that happened on one of my jobs. The app writes the words. */
export interface Notification {
  id: string;
  /** A newer server may send a type this app doesn't know. */
  type: Exclude<JobEventType, "PASSED"> | "MESSAGE";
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

export interface Notifications {
  unread: number;
  /** Newest first. */
  items: Notification[];
}

export const notificationsApi = {
  list: (token: string | null, signal?: AbortSignal) => api.get<Notifications>("/notifications", { token, signal }),
  /** Without ids, all of them. */
  markRead: (ids: string[] | undefined, token: string | null) => api.post<{ unread: number }>("/notifications/read", ids ? { ids } : {}, { token }),
};
