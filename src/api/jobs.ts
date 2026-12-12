import { api } from "./client";
import type { SgAddress } from "./auth";
import type { LicenceType } from "./handyman";
import type { TradeId } from "@/features/home/trades";

export type JobUrgency = "URGENT" | "SCHEDULED";
export type TimeSlot = "MORNING" | "AFTERNOON" | "EVENING";
/** The work's lifecycle: CONFIRMED is "quote approved", DONE is the handyman's word, COMPLETED the customer's. */
export type JobStatus = "OPEN" | "ACCEPTED" | "QUOTED" | "CONFIRMED" | "IN_PROGRESS" | "DONE" | "COMPLETED" | "CANCELLED";
/** The handyman's travel, tracked apart from the status. */
export type VisitStatus = "NONE" | "ON_THE_WAY" | "ARRIVED";
export type JobParty = "CUSTOMER" | "HANDYMAN" | "SYSTEM";

export type QuoteStatus = "PENDING" | "APPROVED" | "DECLINED" | "SUPERSEDED" | "WITHDRAWN";

/** A handyman's quote. Money in cents. */
export interface Quote {
  id: string;
  status: QuoteStatus;
  callOutFeeCents: number;
  labourCents: number;
  partsCents: number;
  totalCents: number;
  note: string | null;
  createdAt: string;
  decidedAt: string | null;
}

export type JobEventType =
  | "ACCEPTED"
  | "QUOTE_SENT"
  | "QUOTE_APPROVED"
  | "QUOTE_DECLINED"
  | "ON_THE_WAY"
  | "ARRIVED"
  | "STARTED"
  | "DONE"
  | "CONFIRMED"
  | "NOT_DONE"
  | "CANCELLED"
  | "RELEASED"
  | "EXPIRED"
  | "PASSED"
  | "TIME_PROPOSED"
  | "TIME_ACCEPTED"
  | "TIME_DECLINED"
  | "TIME_WITHDRAWN";

/** One step in a job's history, oldest first. */
export interface JobEvent {
  type: JobEventType;
  by: JobParty;
  reasonCode: string | null;
  note: string | null;
  /** ISO 8601, Singapore time. */
  at: string;
}

export interface Cancellation {
  by: JobParty;
  reasonCode: string | null;
}

/** A photo on a job. The link needs no log-in, works for a few minutes and changes on every read: never log it. */
export interface JobPhoto {
  id: string;
  /** A path on the API. */
  url: string;
  mime: "image/jpeg" | "image/png";
  expiresInSeconds: number;
}

/** How someone has been rated: never any single rating. */
export interface Rating {
  /** To one decimal; null while there are none. */
  average: number | null;
  count: number;
}

/** A new day and time one side has proposed and the other hasn't answered. */
export interface TimeChange {
  id: string;
  proposedBy: "CUSTOMER" | "HANDYMAN";
  scheduledDate: string;
  timeSlot: TimeSlot;
  createdAt: string;
}

export interface NewTime {
  scheduledDate: string;
  timeSlot: TimeSlot;
}

export type TimeChangeAnswer = "accept" | "decline" | "withdraw";

export type TimeChangeAction = "PROPOSE_TIME" | "ACCEPT_TIME" | "DECLINE_TIME" | "WITHDRAW_TIME";

/** The handyman who accepted, as the customer sees them. */
export interface JobHandyman {
  /** Null once their account is deleted. */
  username: string | null;
  /** Shown only while the job is active; null afterwards. */
  fullName: string | null;
  trade: TradeId;
  licenceType: LicenceType;
  /** Shown only while the job is active; null for locksmiths. */
  licenceNo: string | null;
  /** HandySG staff matched the full name to the licence. Always false for locksmiths. */
  nameChecked: boolean;
  jobsCompleted: number;
  /** As rated by customers. */
  rating: Rating;
  /** False when an unfinished job's handyman can no longer act on it (suspended, account gone, licence lapsed). */
  available: boolean;
}

export type CustomerAction = "EDIT" | "CANCEL" | "APPROVE_QUOTE" | "DECLINE_QUOTE" | "CONFIRM_DONE" | "NOT_DONE" | "RATE" | TimeChangeAction;

export type CancelReason = "CHANGED_PLANS" | "FOUND_SOMEONE_ELSE" | "HANDYMAN_LATE" | "QUOTE_NOT_RIGHT" | "OTHER";

/** The backend's limits on the note sent with "not done". */
export const NOT_DONE_NOTE_MIN = 10;
export const NOT_DONE_NOTE_MAX = 500;

/** GET /jobs/options: what the booking screen shows before posting. */
export interface JobOptions {
  callOutFeeCents: number;
  currency: "SGD";
  /** Every time window and its label. */
  timeSlots: { id: TimeSlot; label: string }[];
  /** The days that can be booked ("YYYY-MM-DD", Singapore), from today if any window is still open, each with its open windows. */
  dates: { date: string; timeSlots: TimeSlot[] }[];
  descriptionMin: number;
  descriptionMax: number;
  maxPhotos: number;
  photoMaxBytes: number;
  /** Hours an urgent job stays open before it is cancelled if nobody accepts. */
  urgentExpiryHours: number;
  /** A window today can be booked only if it starts at least this many minutes from now. */
  sameDayLeadMinutes: number;
  /** Days before its day that a scheduled job becomes visible to handymen. Absent from older servers: then the app says nothing about it. */
  openDaysBefore?: number;
}

export interface PostJobInput {
  trade: TradeId;
  description: string;
  urgency: JobUrgency;
  /** SCHEDULED only: one of the options' dates, and a window open that day. */
  scheduledDate?: string;
  timeSlot?: TimeSlot;
  /** A saved address's id. */
  addressId: string;
  /** Book again: a favourite's id (not the handyman's). The job stays open to everyone; that handyman is only told. 404 when it isn't mine, 422 "trade_mismatch". */
  preferredHandymanId?: string;
}

/** Changes to an open job: any of these. "When" is sent whole: urgency, plus date and slot for SCHEDULED. */
export interface UpdateJobInput {
  description?: string;
  urgency?: JobUrgency;
  scheduledDate?: string;
  timeSlot?: TimeSlot;
  addressId?: string;
}

/** A job as its customer sees it. */
export interface CustomerJob {
  id: string;
  trade: TradeId;
  description: string;
  urgency: JobUrgency;
  scheduledDate: string | null;
  timeSlot: TimeSlot | null;
  status: JobStatus;
  callOutFeeCents: number;
  address: SgAddress;
  /** ISO 8601, Singapore time. */
  createdAt: string;
  /** When the status last changed (ISO 8601, Singapore time). Same as createdAt until it moves on. */
  statusChangedAt: string;
  visitStatus: VisitStatus;
  visitStatusChangedAt: string | null;
  /** The handyman's own estimate when setting off. */
  etaMinutes: number | null;
  /** Null while the job is open. */
  handyman: JobHandyman | null;
  /** The quote waiting for an answer, else the approved one. */
  quote: Quote | null;
  approvedQuote: Quote | null;
  /** While a new quote waits: the total of the one it replaced (or that was declined), else null. */
  previousQuoteTotalCents: number | null;
  /** When the job is cancelled automatically if nobody accepts it (ISO 8601, Singapore time). Null unless OPEN. */
  expiresDt: string | null;
  /** While OPEN: when it was posted or last reopened (ISO 8601, Singapore time). Absent from older servers. */
  openSince?: string | null;
  /** A scheduled job booked far ahead is hidden from handymen until this Singapore date ("YYYY-MM-DD"). Null or absent (older servers): visible already, say nothing. */
  visibleToHandymenFrom?: string | null;
  /** While OPEN, on one job only: how many handymen can see it. Null below the server's privacy floor, in lists, and from older servers. */
  eligibleHandymen?: number | null;
  /** True when `eligibleHandymen` is capped: "that many or more". */
  eligibleHandymenOrMore?: boolean;
  /** Offers on (the server has `job.offers_enabled`): handymen waiting for the customer's answer on an open job (0 when none, null once not open). The key is absent when offers are off or the server is older: then everything works as before. */
  offerCount?: number | null;
  /** Favourites on: the handyman the customer asked for, while the job is open. Null when none or they can't work now; absent from older servers. */
  preferredHandyman?: { username: string } | null;
  /** Favourites on, completed job only: the handyman can be saved. All three keys are absent when favourites are off or the server is older: then nothing changes. */
  canFavourite?: boolean;
  isFavourite?: boolean;
  /** The favourite's id when `isFavourite`. */
  favouriteId?: string | null;
  cancellation: Cancellation | null;
  /** Filled on one job (and action answers); empty in lists. */
  events: JobEvent[];
  /** What the customer can do now. The server decides; the app only shows these. */
  actions: CustomerAction[];
  unreadMessages: number;
  /** A message can be sent now. */
  canMessage: boolean;
  /** I have a problem report on this job that HandySG hasn't resolved. */
  reportOpen: boolean;
  /** The stars I gave the other side on this job. */
  myRating: number | null;
  photoCount: number;
  /** Filled on one job (and action answers); empty in lists. */
  photos: JobPhoto[];
  /** The proposed new time waiting for an answer. */
  timeChange: TimeChange | null;
}

const jobPath = (id: string, action: string) => `/jobs/${encodeURIComponent(id)}/${action}`;

/** The signed-in customer's jobs (backend/src/job). Every call needs the access token. */
export const jobsApi = {
  options: (token: string | null) => api.get<JobOptions>("/jobs/options", { token }),
  post: (input: PostJobInput, token: string | null) => api.post<CustomerJob>("/jobs", input, { token }),
  list: (token: string | null, signal?: AbortSignal) => api.get<CustomerJob[]>("/jobs", { token, signal }),
  /** Only while the job is open; 409 once a technician has accepted it. */
  update: (id: string, changes: UpdateJobInput, token: string | null) => api.patch<CustomerJob>(`/jobs/${encodeURIComponent(id)}`, changes, { token }),
  /** Until work starts. The reason is optional. */
  cancel: (id: string, token: string | null, reasonCode?: CancelReason) => api.post<CustomerJob>(jobPath(id, "cancel"), reasonCode ? { reasonCode } : undefined, { token }),
  /** 409 "quote_changed" if that quote has been replaced or withdrawn. */
  approveQuote: (id: string, quoteId: string, token: string | null) => api.post<CustomerJob>(jobPath(id, "quote/approve"), { quoteId }, { token }),
  declineQuote: (id: string, quoteId: string, token: string | null) => api.post<CustomerJob>(jobPath(id, "quote/decline"), { quoteId }, { token }),
  confirmDone: (id: string, token: string | null) => api.post<CustomerJob>(jobPath(id, "confirm-done"), undefined, { token }),
  notDone: (id: string, note: string, token: string | null) => api.post<CustomerJob>(jobPath(id, "not-done"), { note }, { token }),
  /** Once, on a completed job; it can't be changed. 409 "already_rated" or "rating_closed". */
  rate: (id: string, stars: number, token: string | null) => api.post<CustomerJob>(jobPath(id, "rating"), { stars }, { token }),
  /** One JPG or PNG, only while the job is open. Not safe to repeat blindly: after a lost reply, reload the job first. */
  addPhoto: (id: string, photo: Blob, token: string | null) => {
    const form = new FormData();
    form.append("photo", photo);
    return api.post<CustomerJob>(jobPath(id, "photos"), form, { token });
  },
  removePhoto: (id: string, photoId: string, token: string | null) => api.delete<CustomerJob>(jobPath(id, `photos/${encodeURIComponent(photoId)}`), { token }),
  /** A new proposal replaces the pending one. 409 "job_started" or "job_state_changed". */
  proposeTime: (id: string, when: NewTime, token: string | null) => api.post<CustomerJob>(jobPath(id, "time-change"), when, { token }),
  /** 409 "proposal_changed", or "time_unavailable" when accepting a window that has ended. */
  answerTime: (id: string, answer: TimeChangeAnswer, proposalId: string, token: string | null) => api.post<CustomerJob>(jobPath(id, `time-change/${answer}`), { proposalId }, { token }),
  get: (id: string, token: string | null, signal?: AbortSignal) => api.get<CustomerJob>(`/jobs/${encodeURIComponent(id)}`, { token, signal }),
};
