import { ApiError } from "./ApiError";
import { api } from "./client";
import type { SgAddress } from "./auth";
import type { Cancellation, JobEvent, JobPhoto, JobStatus, JobUrgency, NewTime, Quote, Rating, TimeChange, TimeChangeAction, TimeChangeAnswer, TimeSlot, VisitStatus } from "./jobs";
import type { TradeId } from "@/features/home/trades";

/** An open job a handyman could take: no address, no customer, contact details hidden in the text. */
export interface AvailableJob {
  id: string;
  trade: TradeId;
  description: string;
  urgency: JobUrgency;
  scheduledDate: string | null;
  timeSlot: TimeSlot | null;
  postalSector: string;
  /** The district, "Singapore" if unknown. */
  area: string;
  district: number | null;
  /** In one of my preferred districts (false while I've chosen none). */
  preferred: boolean;
  callOutFeeCents: number;
  openSince: string;
  /** How many photos the customer added. They can be seen only once the job is mine. */
  photoCount: number;
  /**
   * Only when HandySG has offers switched on (an older or flag-off server sends neither key): I already
   * offered on this job, and the job already holds all the offers it takes. Never a count, never who.
   */
  offered?: boolean;
  enoughOffers?: boolean;
}

/** Offers are on for this job when the server sends the keys: then the app offers instead of accepting. */
export const offersOn = (job: Pick<AvailableJob, "offered" | "enoughOffers">): boolean => typeof job.offered === "boolean" || typeof job.enoughOffers === "boolean";

/** How long an urgent offer says it will take to arrive. */
export const OFFER_ETA_MINUTES = [30, 60, 90, 120, 180] as const;
export type OfferEtaMinutes = (typeof OFFER_ETA_MINUTES)[number];

export type OfferStatus = "ACTIVE" | "WITHDRAWN" | "DECLINED" | "NOT_CHOSEN" | "CHOSEN";

/** My own offer on a job. `etaMinutes` only on urgent jobs. */
export interface JobOffer {
  id: string;
  status: OfferStatus;
  etaMinutes: number | null;
  offeredAt: string;
}

/** One of my offers with its job (no address, no customer) and my quote on it. */
export interface MyOffer extends JobOffer {
  jobStatus: JobStatus;
  job: AvailableJob;
  quote: Quote | null;
}

export type HandymanAction = "ACCEPT" | "PASS" | "SEND_QUOTE" | "ON_THE_WAY" | "ARRIVED" | "START" | "DONE" | "RELEASE" | "CUSTOMER_NOT_HOME" | "RATE" | TimeChangeAction;

/** A job as the handyman sees it: one they hold, or a preview of an open one. */
export interface HandymanJob extends AvailableJob {
  status: JobStatus;
  visitStatus: VisitStatus;
  visitStatusChangedAt: string | null;
  etaMinutes: number | null;
  statusChangedAt: string;
  acceptedAt: string | null;
  /** Both only while the job is mine and unfinished. */
  customer: { username: string | null; rating: Rating } | null;
  address: SgAddress | null;
  quote: Quote | null;
  approvedQuote: Quote | null;
  cancellation: Cancellation | null;
  events: JobEvent[];
  /** What I can do now. The server decides; the app only shows these. */
  actions: HandymanAction[];
  /** Mine and unfinished, but I no longer hold a usable licence for its trade. */
  approvalLapsed: boolean;
  unreadMessages: number;
  canMessage: boolean;
  /** I have a problem report on this job that HandySG hasn't resolved. */
  reportOpen: boolean;
  /** The stars I gave the customer on this job. */
  myRating: number | null;
  /** Only on one job (and action answers) that's mine, until it's marked done. */
  photos: JobPhoto[];
  /** The proposed new time waiting for an answer. */
  timeChange: TimeChange | null;
  /** My offer on this open job (offers on only); null before I offer. */
  offer?: JobOffer | null;
}

/** A job still on me, or one staff closed: all a suspended handyman can see. Never an address, description or customer. */
export interface HeldJob {
  id: string;
  trade: TradeId;
  status: JobStatus;
  statusChangedAt: string;
  reportOpen: boolean;
  /** Set once staff closed it. `reason` is null if since removed. */
  staffClose: { reason: string | null; at: string } | null;
}

export interface AvailableJobs {
  approvedTrades: TradeId[];
  jobs: AvailableJob[];
}

export const ETA_MINUTES = [15, 30, 45, 60] as const;
export type EtaMinutes = (typeof ETA_MINUTES)[number];

export type ReleaseReason = "CANT_MAKE_IT" | "NOT_AS_DESCRIBED" | "TOO_FAR" | "CUSTOMER_NOT_HOME" | "OTHER";

export interface QuoteInput {
  labourCents: number;
  partsCents: number;
  note?: string;
}

/** The backend's limits on quote and release notes. */
export const HANDYMAN_NOTE_MAX = 500;

const path = (id: string, action?: string) => `/handyman/jobs/${encodeURIComponent(id)}${action ? `/${action}` : ""}`;

/** The approved handyman's side of jobs. Every call needs the access token; 403 "handyman_not_approved" otherwise. */
export const handymanJobsApi = {
  available: (token: string | null, signal?: AbortSignal) => api.get<AvailableJobs>("/handyman/jobs/available", { token, signal }),
  /** How many open jobs `available` could show (not capped at 50): the Work tab's badge. 403 "handyman_not_approved" like `available`. */
  availableCount: (token: string | null, signal?: AbortSignal) => api.get<{ count: number }>("/handyman/jobs/available/count", { token, signal }),
  /** Jobs I hold or held: active first, then past. */
  list: (token: string | null, signal?: AbortSignal) => api.get<HandymanJob[]>("/handyman/jobs", { token, signal }),
  get: (id: string, token: string | null, signal?: AbortSignal) => api.get<HandymanJob>(path(id), { token, signal }),
  /** Unfinished jobs on me and ones staff closed, latest first. Works while suspended. */
  held: (token: string | null, signal?: AbortSignal) => api.get<HeldJob[]>("/handyman/jobs/held", { token, signal }),
  /** 409 "job_taken", "job_unavailable" or "too_many_active_jobs". */
  accept: (id: string, token: string | null) => api.post<HandymanJob>(path(id, "accept"), undefined, { token }),
  /** Offer to do an open job (offers on). Urgent jobs need `etaMinutes`, scheduled ones refuse it. 409 "enough_offers", "too_many_open_offers", "offer_withdrawn", "job_taken", "job_unavailable" or "job_state_changed". */
  offer: (id: string, etaMinutes: OfferEtaMinutes | undefined, token: string | null) =>
    api.post<JobOffer>(path(id, "offer"), etaMinutes ? { etaMinutes } : {}, { token }),
  /** Withdraws my waiting offer for good: I can't offer on this job again. Withdrawing twice is fine. */
  withdrawOffer: (id: string, token: string | null) => api.delete<{ withdrawn: true }>(path(id, "offer"), { token }),
  /** My offers (waiting first, then newest). Null when the server has offers off (404 "offers_disabled"). */
  offers: (token: string | null, signal?: AbortSignal) =>
    api.get<MyOffer[]>("/handyman/offers", { token, signal }).catch((e: unknown) => {
      if (e instanceof ApiError && e.httpStatus === 404) return null;
      throw e;
    }),
  /** A quote on a waiting offer; the job stays open. 404 without an offer. */
  offerQuote: (id: string, input: QuoteInput, token: string | null) => api.post<Quote>(path(id, "offer/quote"), input, { token }),
  /** Hides an open job from me for good. */
  pass: (id: string, token: string | null) => api.post<{ passed: true }>(path(id, "pass"), undefined, { token }),
  quote: (id: string, input: QuoteInput, token: string | null) => api.post<HandymanJob>(path(id, "quote"), input, { token }),
  onTheWay: (id: string, etaMinutes: EtaMinutes | undefined, token: string | null) => api.post<HandymanJob>(path(id, "on-the-way"), etaMinutes ? { etaMinutes } : {}, { token }),
  arrived: (id: string, token: string | null) => api.post<HandymanJob>(path(id, "arrived"), undefined, { token }),
  start: (id: string, token: string | null) => api.post<HandymanJob>(path(id, "start"), undefined, { token }),
  done: (id: string, token: string | null) => api.post<HandymanJob>(path(id, "done"), undefined, { token }),
  /** Once, on a completed job; it can't be changed. 409 "already_rated" or "rating_closed". */
  rate: (id: string, stars: number, token: string | null) => api.post<HandymanJob>(path(id, "rating"), { stars }, { token }),
  proposeTime: (id: string, when: NewTime, token: string | null) => api.post<HandymanJob>(path(id, "time-change"), when, { token }),
  answerTime: (id: string, answer: TimeChangeAnswer, proposalId: string, token: string | null) => api.post<HandymanJob>(path(id, `time-change/${answer}`), { proposalId }, { token }),
  /** Gives the job up before work starts. "CUSTOMER_NOT_HOME" (once arrived) cancels it instead of reopening it. */
  release: (id: string, reasonCode: ReleaseReason, note: string | undefined, token: string | null) =>
    api.post<{ released: true }>(path(id, "release"), { reasonCode, ...(note ? { note } : {}) }, { token }),
};
