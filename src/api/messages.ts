import { api } from "./client";
import type { JobSide } from "@/features/jobs/jobFormat";

export interface Message {
  id: string;
  mine: boolean;
  /** Phone numbers, emails, postal codes and unit numbers arrive as "[hidden]". */
  body: string;
  /** ISO 8601, Singapore time. */
  at: string;
}

export interface MessagePage {
  canSend: boolean;
  /** True: this is the whole thread. False: only what is newer than `after`. */
  replace: boolean;
  /** Oldest first. */
  messages: Message[];
}

export const MESSAGE_MAX = 1000;

const path = (side: JobSide, jobId: string) => `${side === "HANDYMAN" ? "/handyman" : ""}/jobs/${encodeURIComponent(jobId)}/messages`;

/** The chat on a job, from either side (backend/src/job). Reading marks the other side's messages read. */
export const messagesApi = {
  list: (side: JobSide, jobId: string, after: string | undefined, token: string | null, signal?: AbortSignal) =>
    api.get<MessagePage>(`${path(side, jobId)}${after ? `?after=${encodeURIComponent(after)}` : ""}`, { token, signal }),
  /** 409 "chat_closed" once messages can't be sent on this job. */
  send: (side: JobSide, jobId: string, body: string, token: string | null) => api.post<Message>(path(side, jobId), { body }, { token }),
};
