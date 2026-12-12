import { ApiError } from "./ApiError";
import { api } from "./client";
import type { TradeId } from "@/features/home/trades";

export type StatementSide = "CUSTOMER" | "HANDYMAN";
export const PAYMENT_METHODS = ["CASH", "PAYNOW", "BANK_TRANSFER", "OTHER"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
/** From the two amounts only. Each side gets the state, never the other side's entry. */
export type PaymentState = "NONE" | "CUSTOMER_ONLY" | "HANDYMAN_ONLY" | "BOTH_AGREE" | "DIFFERENT";
/** The key of the fixed wording the app renders. The server never sends the words. */
export const DISCLAIMER_KEY = "STATEMENT_V1";

/** One side's own payment entry (backend/src/statement). The other side's is never sent. */
export interface PaymentEntry {
  amountCents: number;
  method: PaymentMethod;
  /** Singapore date, YYYY-MM-DD. */
  paidOn: string;
}

/** A job statement as one side sees it. No address, description, photos, full name or licence number. */
export interface Statement {
  jobId: string;
  trade: TradeId;
  /** Null for an urgent job. */
  scheduledDate: string | null;
  /** Null while the job is only DONE. */
  completedDate: string | null;
  callOutFeeCents: number;
  labourCents: number;
  partsCents: number;
  totalCents: number;
  status: "DONE" | "COMPLETED";
  /** The customer's view only: the handyman's username and licence type. Null in the handyman's view. */
  counterpart: { username: string; licenceType: "PUB" | "EMA" | "LOCKSMITH" | string } | null;
  paymentState: PaymentState;
  myEntry: PaymentEntry | null;
  /** The Singapore date entries close; null while the job is only DONE. */
  closesOn: string | null;
  canEdit: boolean;
  disclaimerKey: string;
}

export interface StatementPage {
  items: Statement[];
  /** Pass as `after` for the next page; null on the last. */
  next: string | null;
}

/** Any 404 on the list means statements are off (404 "statements_disabled") or the server is older: nothing to show. */
const whenOff = (e: unknown): null => {
  if (e instanceof ApiError && e.httpStatus === 404) return null;
  throw e;
};

const prefix = (side: StatementSide) => (side === "HANDYMAN" ? "/handyman" : "");
const enc = encodeURIComponent;

/** Job statements (flag `statements.enabled`). Every call needs the access token. */
export const statementsApi = {
  /** Null when the server has statements off (or is older). Newest job first, 50 a page. */
  list: (side: StatementSide, token: string | null, after?: string | null, signal?: AbortSignal) =>
    api.get<StatementPage>(`${prefix(side)}/statements${after ? `?after=${enc(after)}` : ""}`, { token, signal }).catch(whenOff),
  /** 404 when this job has no statement for this person, or statements are off. */
  get: (side: StatementSide, jobId: string, token: string | null, signal?: AbortSignal) => api.get<Statement>(`${prefix(side)}/jobs/${enc(jobId)}/statement`, { token, signal }),
  /** Records or corrects my own entry; the same values again are fine (200). 409 `statement_closed`, 409 `too_many_corrections`. */
  put: (side: StatementSide, jobId: string, entry: PaymentEntry, token: string | null) => api.put<Statement>(`${prefix(side)}/jobs/${enc(jobId)}/payment`, entry, { token }),
};
