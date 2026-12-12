import { ApiError } from "./ApiError";
import { api } from "./client";
import type { CustomerJob, Rating } from "./jobs";
import type { LicenceType } from "./handyman";
import type { Message, MessagePage } from "./messages";

/** One waiting offer on the customer's open job, as the customer sees it (backend/src/job/CustomerOffer.service.ts). No full name, licence number or address before choosing. */
export interface CustomerOffer {
  id: string;
  /** Urgent jobs only: how long they say they need to arrive. */
  etaMinutes: number | null;
  offeredAt: string;
  handyman: {
    username: string;
    /** Null when no approved licence for the trade is left. */
    licenceType: LicenceType | null;
    nameChecked: boolean;
    jobsCompleted: number;
    rating: Rating;
  };
  /** Their waiting quote (call-out fee included), or none yet. */
  quote: { id: string; totalCents: number } | null;
  unreadMessages: number;
  /** Only ever true or absent (backend/docs/flows/neighbourhood.md): absent = feature off or an older server. Never a number or the district. */
  workedInYourDistrict?: boolean;
}

const base = (jobId: string) => `/jobs/${encodeURIComponent(jobId)}/offers`;
const one = (jobId: string, offerId: string) => `${base(jobId)}/${encodeURIComponent(offerId)}`;

/** 404 "offers_disabled": the server has offers off (or an older server): nothing to show. */
const whenOff = (e: unknown): null => {
  if (e instanceof ApiError && e.httpStatus === 404 && e.code === "offers_disabled") return null;
  throw e;
};

/** The customer's side of multi-offer. Every call needs the access token. */
export const offersApi = {
  /** Oldest first; empty once the job isn't open. Null when the server has offers off. */
  list: (jobId: string, token: string | null, signal?: AbortSignal) => api.get<CustomerOffer[]>(base(jobId), { token, signal }).catch(whenOff),
  /** Picks this handyman (the job locks to them) and approves the quote the customer saw, if any. 409 "quote_changed", "offer_unavailable", "handyman_too_busy", "job_state_changed". */
  choose: (jobId: string, offerId: string, quoteId: string | undefined, token: string | null) =>
    api.post<CustomerJob>(`${one(jobId, offerId)}/choose`, quoteId ? { quoteId } : {}, { token }),
  /** Turns this handyman down for good; answers with the offers still waiting. */
  decline: (jobId: string, offerId: string, token: string | null) => api.post<CustomerOffer[]>(`${one(jobId, offerId)}/decline`, undefined, { token }),
  /** The chat with one offeror. Reading marks theirs as read. */
  messages: (jobId: string, offerId: string, after: string | undefined, token: string | null, signal?: AbortSignal) =>
    api.get<MessagePage>(`${one(jobId, offerId)}/messages${after ? `?after=${encodeURIComponent(after)}` : ""}`, { token, signal }),
  /** 409 "chat_closed" once the offer or job has closed. */
  send: (jobId: string, offerId: string, body: string, token: string | null) => api.post<Message>(`${one(jobId, offerId)}/messages`, { body }, { token }),
};
