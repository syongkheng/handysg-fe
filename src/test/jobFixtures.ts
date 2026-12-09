// Jobs and quotes as the API sends them, for tests. Each test overrides what it's about.
import type { AvailableJob, HandymanJob } from "@/api/handymanJobs";
import type { CustomerJob, JobHandyman, Quote } from "@/api/jobs";

const AT = "2026-11-22T11:48:07.749+08:00";

export const quote = (over: Partial<Quote> = {}): Quote => ({
  id: "Qt12abCD",
  status: "PENDING",
  callOutFeeCents: 100,
  labourCents: 8000,
  partsCents: 3950,
  totalCents: 12050,
  note: null,
  createdAt: AT,
  decidedAt: null,
  ...over,
});

export const handyman = (over: Partial<JobHandyman> = {}): JobHandyman => ({
  username: "sam_the_plumber",
  fullName: "Samuel Tan",
  trade: "PLUMBER",
  licenceType: "PUB",
  licenceNo: "PUB-12345",
  nameChecked: true,
  jobsCompleted: 3,
  rating: { average: null, count: 0 },
  available: true,
  ...over,
});

export const customerJob = (over: Partial<CustomerJob> = {}): CustomerJob => ({
  id: "Jb12abCD",
  trade: "PLUMBER",
  description: "Leaking pipe. Under the kitchen sink.",
  urgency: "SCHEDULED",
  scheduledDate: "2030-01-08",
  timeSlot: "MORNING",
  status: "OPEN",
  callOutFeeCents: 100,
  address: { postalCode: "560406", line1: "406 ANG MO KIO AVENUE 10", line2: "AMK Court", floor: "05", unit: "123" },
  createdAt: AT,
  statusChangedAt: AT,
  visitStatus: "NONE",
  visitStatusChangedAt: null,
  etaMinutes: null,
  handyman: over.status && over.status !== "OPEN" && over.status !== "CANCELLED" ? handyman() : null,
  quote: null,
  approvedQuote: null,
  previousQuoteTotalCents: null,
  expiresDt: null,
  cancellation: null,
  events: [],
  actions: !over.status || over.status === "OPEN" ? ["EDIT", "CANCEL"] : [],
  unreadMessages: 0,
  canMessage: false,
  reportOpen: false,
  myRating: null,
  photoCount: 0,
  photos: [],
  timeChange: null,
  ...over,
});

export const availableJob = (over: Partial<AvailableJob> = {}): AvailableJob => ({
  id: "Jb12abCD",
  trade: "PLUMBER",
  description: "Leaking pipe. Under the kitchen sink.",
  urgency: "SCHEDULED",
  scheduledDate: "2030-01-08",
  timeSlot: "MORNING",
  postalSector: "56",
  area: "Ang Mo Kio",
  district: 20,
  preferred: false,
  callOutFeeCents: 100,
  openSince: AT,
  photoCount: 0,
  ...over,
});

/** A job I hold, accepted and not yet travelling; pass `actions` for what the server would offer. */
export const handymanJob = (over: Partial<HandymanJob> = {}): HandymanJob => ({
  ...availableJob(),
  status: "ACCEPTED",
  visitStatus: "NONE",
  visitStatusChangedAt: null,
  etaMinutes: null,
  statusChangedAt: AT,
  acceptedAt: AT,
  customer: { username: "tan_ah_kow", rating: { average: null, count: 0 } },
  address: { postalCode: "560406", line1: "406 ANG MO KIO AVENUE 10", line2: "AMK Court", floor: "05", unit: "123" },
  quote: null,
  approvedQuote: null,
  cancellation: null,
  events: [],
  actions: ["SEND_QUOTE", "ON_THE_WAY", "RELEASE"],
  approvalLapsed: false,
  unreadMessages: 0,
  canMessage: true,
  reportOpen: false,
  myRating: null,
  photos: [],
  timeChange: null,
  ...over,
});
