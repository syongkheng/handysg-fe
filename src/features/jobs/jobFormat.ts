import type { SgAddress } from "@/api/auth";
import type { Cancellation, CustomerJob, JobHandyman, JobStatus, Quote, TimeSlot, VisitStatus } from "@/api/jobs";
import type { IconName, PillTone } from "@/components";
import { TRADES, type TradeId } from "@/features/home/trades";

/** Matches the backend's TIME_SLOT_LABELS (backend/src/job/Job.ts). */
export const TIME_SLOT_LABELS: Record<TimeSlot, string> = {
  MORNING: "9am – 12pm",
  AFTERNOON: "12pm – 3pm",
  EVENING: "3pm – 6pm",
};

const SG_OFFSET_MS = 8 * 60 * 60 * 1000;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Singapore's calendar date as "YYYY-MM-DD", `days` from today. Singapore has no daylight saving. */
export function sgDate(days = 0, now: Date = new Date()): string {
  return new Date(now.getTime() + SG_OFFSET_MS + days * 86_400_000).toISOString().slice(0, 10);
}

/** "2026-11-26" → { weekday: "Thu", day: "26 Nov" } (or "Today" / "Tomorrow" as the weekday), for day chips. */
export function dayChip(date: string, now: Date = new Date()): { weekday: string; day: string } {
  const d = new Date(`${date}T00:00:00Z`);
  const weekday = date === sgDate(0, now) ? "Today" : date === sgDate(1, now) ? "Tomorrow" : WEEKDAYS[d.getUTCDay()];
  return { weekday, day: `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}` };
}

/** "2026-11-23" → "Tomorrow", "Today", or "Mon 23 Nov". */
export function dayLabel(date: string, now: Date = new Date()): string {
  if (date === sgDate(0, now)) return "Today";
  if (date === sgDate(1, now)) return "Tomorrow";
  const d = new Date(`${date}T00:00:00Z`);
  return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

/** "2026-11-22T11:48:07.749+08:00" (Singapore time from the API) → "22 Nov 2026", whatever the device's time zone. */
export function formatDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  const [, y, mo, d] = m;
  return `${Number(d)} ${MONTHS[Number(mo) - 1]} ${y}`;
}

/** "2026-11-22T11:48:07.749+08:00" (Singapore time from the API) → "22 Nov 2026, 11:48am". */
export function formatPostedAt(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(iso);
  if (!m) return iso;
  const [, y, mo, d, h, mi] = m;
  const hour = Number(h);
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${Number(d)} ${MONTHS[Number(mo) - 1]} ${y}, ${h12}:${mi}${hour < 12 ? "am" : "pm"}`;
}

/** "2026-11-24T13:05:00+08:00" → "today, 1:05pm", "yesterday, 9:30am", "22 Nov, 11:48am" or "22 Nov 2025, 11:48am". */
export function formatWhen(iso: string, now: Date = new Date()): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(iso);
  if (!m) return iso;
  const [, y, mo, d, h, mi] = m;
  const hour = Number(h);
  const time = `${hour % 12 === 0 ? 12 : hour % 12}:${mi}${hour < 12 ? "am" : "pm"}`;
  const date = `${y}-${mo}-${d}`;
  if (date === sgDate(0, now)) return `today, ${time}`;
  if (date === sgDate(-1, now)) return `yesterday, ${time}`;
  const day = `${Number(d)} ${MONTHS[Number(mo) - 1]}`;
  return `${y === sgDate(0, now).slice(0, 4) ? day : `${day} ${y}`}, ${time}`;
}

/** When the job's status last changed, for the progress bubble: "Since today, 1:05pm", "Cancelled 22 Nov, 11:48am", "Done …". */
export function jobStatusTime(job: Pick<CustomerJob, "status" | "statusChangedAt">, now: Date = new Date()): string {
  const prefix = job.status === "CANCELLED" ? "Cancelled" : job.status === "COMPLETED" ? "Done" : "Since";
  return `${prefix} ${formatWhen(job.statusChangedAt, now)}`;
}

/** Whose view of a job: the words differ ("Quote to approve" or "Waiting for approval"). */
export type JobSide = "CUSTOMER" | "HANDYMAN";

/** What the status words and the progress bar need, from either side's job. */
export interface JobProgress {
  status: JobStatus;
  trade: TradeId;
  visitStatus: VisitStatus;
  cancellation: Cancellation | null;
  approvedQuote: Quote | null;
  /** Customer's job: set once someone has accepted. */
  handyman?: object | null;
  /** Handyman's job: set once I accepted. */
  acceptedAt?: string | null;
}

/** Done or cancelled: nothing more will happen to it. */
export const isFinished = (status: JobStatus): boolean => status === "COMPLETED" || status === "CANCELLED";

/** The job timeline's steps, and how far a job has got (index of the current step). */
export const JOB_STEPS = ["Posted", "Accepted", "Quote approved", "Done"] as const;
export function jobStepIndex(job: Pick<JobProgress, "status" | "approvedQuote" | "handyman" | "acceptedAt">): number {
  switch (job.status) {
    case "OPEN":
      return 0;
    case "ACCEPTED":
    case "QUOTED":
      return 1;
    case "CONFIRMED":
    case "IN_PROGRESS":
    case "DONE":
      return 2;
    case "COMPLETED":
      return 3;
    // A cancelled job stays where it stopped.
    case "CANCELLED":
      return job.approvedQuote ? 2 : job.handyman || job.acceptedAt ? 1 : 0;
  }
}

/** What the job's next step is waiting on ("Waiting for a plumber to accept"); none once it's finished. */
export function jobWaitingFor(job: Pick<JobProgress, "status" | "trade" | "visitStatus"> & { offerCount?: number | null }, side: JobSide = "CUSTOMER"): string | undefined {
  const trade = tradeName(job.trade).toLowerCase();
  const mine = side === "HANDYMAN";
  const { visitStatus } = job;
  switch (job.status) {
    case "OPEN":
      if (!mine && typeof job.offerCount === "number") return job.offerCount > 0 ? `Waiting for you to choose from ${job.offerCount} ${job.offerCount === 1 ? "offer" : "offers"}` : "Waiting for handymen to offer";
      return mine ? undefined : `Waiting for ${TRADES.find((t) => t.id === job.trade)?.withArticle ?? "a handyman"} to accept`;
    case "ACCEPTED":
      if (visitStatus === "ON_THE_WAY") return mine ? "You’re on your way. Send the quote once you’ve seen the job" : `The ${trade} is on the way. You’ll approve a quote before any work`;
      if (visitStatus === "ARRIVED") return mine ? "You’ve arrived. Send your quote" : `The ${trade} has arrived. Waiting for their quote`;
      return mine ? "Send your quote when you know the cost" : `Waiting for the ${trade}’s quote`;
    case "QUOTED":
      return mine ? "Waiting for the customer to approve your quote" : "Waiting for you to approve the quote";
    case "CONFIRMED":
      if (visitStatus === "ON_THE_WAY") return mine ? "Tap “I’ve arrived” when you get there" : `The ${trade} is on the way`;
      if (visitStatus === "ARRIVED") return mine ? "Start the work when you’re ready" : `The ${trade} has arrived. Work hasn’t started yet`;
      return mine ? "Set off when it’s time" : `Waiting for the ${trade} to set off`;
    case "IN_PROGRESS":
      return mine ? "Mark the job done when you’ve finished" : `Waiting for the ${trade} to finish`;
    case "DONE":
      return mine ? "Waiting for the customer to confirm" : "Waiting for you to confirm it’s done";
    default:
      return undefined;
  }
}

/** How long ago, in plain words: "Posted just now", "Posted 12 min ago", "Posted 3 hr ago", "Posted 2 days ago". */
export function postedAgo(iso: string, now: Date = new Date()): string {
  const minutes = Math.floor((now.getTime() - Date.parse(iso)) / 60_000);
  if (!Number.isFinite(minutes) || minutes < 1) return "Posted just now";
  if (minutes < 60) return `Posted ${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Posted ${hours} hr ago`;
  const days = Math.floor(hours / 24);
  return `Posted ${days} ${days === 1 ? "day" : "days"} ago`;
}

/** How long a job has been open: "Just posted", "Open for 5 minutes", "Open for 2 hours", "Open for 1 day". */
export function openForText(iso: string, now: Date = new Date()): string {
  const minutes = Math.floor((now.getTime() - Date.parse(iso)) / 60_000);
  if (!Number.isFinite(minutes) || minutes < 1) return "Just posted";
  const unit = (n: number, word: string) => `Open for ${n} ${word}${n === 1 ? "" : "s"}`;
  if (minutes < 60) return unit(minutes, "minute");
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return unit(hours, "hour");
  return unit(Math.floor(hours / 24), "day");
}

/** "12 plumbers can see your job" or "20 or more plumbers can see your job". Nothing when the count is hidden or zero. */
export function eligibleLine(trade: TradeId, count: number | null | undefined, orMore = false): string | undefined {
  if (count == null || count < 1) return undefined;
  const word = `${tradeName(trade).toLowerCase()}${count === 1 && !orMore ? "" : "s"}`;
  return `${orMore ? `${count} or more` : count} ${word} can see your job`;
}

/** "Arriving in about 15 min" while the handyman is on the way and gave an estimate; otherwise nothing. */
export function etaText(job: Pick<JobProgress, "visitStatus"> & { etaMinutes?: number | null }): string | undefined {
  return job.visitStatus === "ON_THE_WAY" && job.etaMinutes ? `Arriving in about ${job.etaMinutes} min` : undefined;
}

/** The progress bar's hold label: "Step 1 of 4 · Posted", or "Stopped at step 1 · Posted" once cancelled. */
export function jobStageLabel(job: Parameters<typeof jobStepIndex>[0]): string {
  const i = jobStepIndex(job);
  return job.status === "CANCELLED" ? `Stopped at step ${i + 1} · ${JOB_STEPS[i]}` : `Step ${i + 1} of ${JOB_STEPS.length} · ${JOB_STEPS[i]}`;
}

/** 100 → "S$1.00", 1000000 → "S$10,000.00". Grouped by hand: not every device's number formatting can. */
export function formatFee(cents: number): string {
  const [dollars, fraction] = (cents / 100).toFixed(2).split(".");
  return `S$${dollars.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${fraction}`;
}

export function tradeName(id: TradeId): string {
  return TRADES.find((t) => t.id === id)?.name ?? id;
}

/** "Urgent · now" or "Tomorrow, 9am – 12pm". */
export function whenLabel(job: Pick<CustomerJob, "urgency" | "scheduledDate" | "timeSlot">, now: Date = new Date()): string {
  if (job.urgency === "URGENT") return "Urgent · now";
  const day = job.scheduledDate ? dayLabel(job.scheduledDate, now) : "Scheduled";
  return job.timeSlot ? `${day}, ${TIME_SLOT_LABELS[job.timeSlot]}` : day;
}

export const photoCountText = (n: number) => `${n} ${n === 1 ? "photo" : "photos"}`;

/** The job's first line, shortened, as its title in lists. */
export function jobTitle(description: string, max = 60): string {
  const first = description.trim().split("\n")[0].trim();
  return first.length > max ? `${first.slice(0, max - 1).trimEnd()}…` : first;
}

/** "406 Ang Mo Kio Avenue 10, #05-123". */
export function formatAddress(a: SgAddress): string {
  const unit = a.floor && a.unit ? `, #${a.floor}-${a.unit}` : "";
  return `${a.line1}${unit}`;
}

export interface JobPill {
  label: string;
  tone: PillTone;
  /** So the status reads at a glance and not by colour alone. */
  icon: IconName;
}

/** The status pill's words, tone and icon. Words always, so colour is never the only signal. */
export function jobStatusPill(job: Pick<JobProgress, "status" | "trade" | "visitStatus" | "cancellation"> & { offerCount?: number | null }, side: JobSide = "CUSTOMER"): JobPill {
  const mine = side === "HANDYMAN";
  // While travelling (or there) that's the news, unless something is waiting on a person.
  if (job.status === "ACCEPTED" || job.status === "CONFIRMED") {
    if (job.visitStatus === "ON_THE_WAY") return { label: "On the way", tone: "info", icon: "pin" };
    if (job.visitStatus === "ARRIVED") return { label: "Arrived", tone: "info", icon: "pin" };
  }
  switch (job.status) {
    case "OPEN":
      // Offers on and some waiting: that is the news for the customer (the handyman's side never sees a count).
      if (!mine && typeof job.offerCount === "number" && job.offerCount > 0) return { label: `${job.offerCount} ${job.offerCount === 1 ? "offer" : "offers"}`, tone: "warning", icon: "alert" };
      return { label: mine ? "Open" : `Finding ${TRADES.find((t) => t.id === job.trade)?.withArticle ?? "a handyman"}`, tone: "info", icon: "activity" };
    case "ACCEPTED":
      return { label: "Accepted", tone: "info", icon: "check" };
    case "QUOTED":
      return mine ? { label: "Waiting for approval", tone: "info", icon: "activity" } : { label: "Quote to approve", tone: "warning", icon: "alert" };
    case "CONFIRMED":
      return { label: "Quote approved", tone: "info", icon: "check" };
    case "IN_PROGRESS":
      return { label: "In progress", tone: "info", icon: "tool" };
    case "DONE":
      return mine ? { label: "Awaiting confirmation", tone: "info", icon: "activity" } : { label: "Confirm it’s done", tone: "warning", icon: "alert" };
    case "COMPLETED":
      return { label: "Done", tone: "success", icon: "checkCircle" };
    case "CANCELLED":
      return { label: job.cancellation?.reasonCode === "EXPIRED" ? "Expired" : "Cancelled", tone: "neutral", icon: "close" };
  }
}

/** Why a job ended, said to whoever is reading. */
export function cancellationMessage(job: Pick<JobProgress, "trade" | "cancellation">, side: JobSide = "CUSTOMER"): string {
  const trade = tradeName(job.trade).toLowerCase();
  const mine = side === "HANDYMAN";
  const by = job.cancellation?.by;
  switch (job.cancellation?.reasonCode) {
    case "ADMIN_CLOSED":
      return "HandySG staff closed this job.";
    case "EXPIRED":
      return mine ? "No one accepted this job in time." : "No one accepted in time. Post it again when you’re ready.";
    case "CUSTOMER_NOT_HOME":
      return mine ? "You closed this job because no one was home." : `Your ${trade} arrived but couldn’t find anyone home, so the job was closed. You can post it again.`;
    case "HANDYMAN_ACCOUNT_DELETED":
      return mine ? "This job was closed." : `The ${trade}’s account was deleted, so this job was closed. You can post it again.`;
    case "CUSTOMER_ACCOUNT_DELETED":
      return mine ? "The customer’s account was deleted, so this job was closed." : "This job was closed.";
    // One code for either side, so neither learns why. Whoever is reading, it's about the other one.
    case "ACCOUNT_UNAVAILABLE":
      return mine ? "The customer can’t carry on with this job, so it was closed." : `Your ${trade} can’t carry on with this job, so it was closed. You can post it again.`;
  }
  // Any reason this app doesn't know yet gets the general words.
  if (by === "CUSTOMER") return mine ? "The customer cancelled this job." : "You cancelled this job.";
  return "This job was cancelled.";
}

/** "Sam Tan", their username without a full name, or that the account is gone. */
export function handymanName(h: Pick<JobHandyman, "fullName" | "username">): string {
  return h.fullName ?? h.username ?? "Handyman (account deleted)";
}

/**
 * "2026-12-09T18:00:00.000+08:00" → "today at 6pm", "tomorrow at 12:30pm" or "Fri 11 Dec at 3pm" (Singapore time).
 * For when an unaccepted job is cancelled by the system.
 */
export function formatExpiry(iso: string, now: Date = new Date()): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(iso);
  if (!m) return iso;
  const [, , , , h, mi] = m;
  const hour = Number(h);
  const time = `${hour % 12 === 0 ? 12 : hour % 12}${mi === "00" ? "" : `:${mi}`}${hour < 12 ? "am" : "pm"}`;
  const day = dayLabel(iso.slice(0, 10), now);
  return `${day === "Today" || day === "Tomorrow" ? day.toLowerCase() : day} at ${time}`;
}

/** The waiting job's one line: when it is cancelled if nobody accepts. Never promises a handyman will come. */
export const expiryLine = (expiresDt: string, now: Date = new Date()) =>
  `No one has accepted yet. We’ll cancel it automatically ${formatExpiry(expiresDt, now)} if no one does.`;
