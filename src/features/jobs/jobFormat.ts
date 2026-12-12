import type { SgAddress } from "@/api/auth";
import type { Cancellation, CustomerJob, JobHandyman, JobStatus, Quote, TimeSlot, VisitStatus } from "@/api/jobs";
import type { IconName, PillTone } from "@/components";
import { TRADES, type TradeId } from "@/features/home/trades";
import { money, t, tn } from "@/i18n";

/** Matches the backend's TIME_SLOT_LABELS (backend/src/job/Job.ts). */
export const TIME_SLOT_LABELS: Record<TimeSlot, string> = {
  get MORNING() {
    return t("job.slot.MORNING");
  },
  get AFTERNOON() {
    return t("job.slot.AFTERNOON");
  },
  get EVENING() {
    return t("job.slot.EVENING");
  },
};

const SG_OFFSET_MS = 8 * 60 * 60 * 1000;
const month = (i: number) => t(`job.date.month.${i + 1}` as "job.date.month.1");
const weekday = (i: number) => t(`job.date.weekday.${i}` as "job.date.weekday.0");
/** The clock in the language's own pattern: "1:05pm", "下午1:05". Hours are 12-hour, as the app has always shown them. */
const clock = (hour: number, mi: string) => t(clockKey(hour), { h: hour % 12 === 0 ? 12 : hour % 12, mm: mi });
/** Which pattern: 12 noon and 12 midnight have their own words in Chinese and Malay. */
const clockKey = (hour: number) =>
  hour === 12 ? "job.date.timeNoon" : hour === 0 ? "job.date.timeMidnight" : hour < 12 ? "job.date.timeAm" : "job.date.timePm";
const clockKeyShort = (hour: number) =>
  hour === 12 ? "job.date.timeNoonShort" : hour === 0 ? "job.date.timeMidnightShort" : hour < 12 ? "job.date.timeAmShort" : "job.date.timePmShort";

/** Singapore's calendar date as "YYYY-MM-DD", `days` from today. Singapore has no daylight saving. */
export function sgDate(days = 0, now: Date = new Date()): string {
  return new Date(now.getTime() + SG_OFFSET_MS + days * 86_400_000).toISOString().slice(0, 10);
}

/** "2026-11-26" → { weekday: "Thu", day: "26 Nov" } (or "Today" / "Tomorrow" as the weekday), for day chips. */
export function dayChip(date: string, now: Date = new Date()): { weekday: string; day: string } {
  const d = new Date(`${date}T00:00:00Z`);
  const wd = date === sgDate(0, now) ? t("job.date.today") : date === sgDate(1, now) ? t("job.date.tomorrow") : weekday(d.getUTCDay());
  return { weekday: wd, day: t("job.date.dayMonth", { day: d.getUTCDate(), month: month(d.getUTCMonth()) }) };
}

/** "2026-11-23" → "Tomorrow", "Today", or "Mon 23 Nov". */
export function dayLabel(date: string, now: Date = new Date()): string {
  if (date === sgDate(0, now)) return t("job.date.today");
  if (date === sgDate(1, now)) return t("job.date.tomorrow");
  const d = new Date(`${date}T00:00:00Z`);
  return t("job.date.weekdayDayMonth", { weekday: weekday(d.getUTCDay()), day: d.getUTCDate(), month: month(d.getUTCMonth()) });
}

/** "2026-11-22T11:48:07.749+08:00" (Singapore time from the API) → "22 Nov 2026", whatever the device's time zone. */
export function formatDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  const [, y, mo, d] = m;
  return t("job.date.dayMonthYear", { day: Number(d), month: month(Number(mo) - 1), year: y });
}

/** "2026-11-22T11:48:07.749+08:00" (Singapore time from the API) → "22 Nov 2026, 11:48am". */
export function formatPostedAt(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(iso);
  if (!m) return iso;
  const [, y, mo, d, h, mi] = m;
  return t("job.date.dateTime", { date: t("job.date.dayMonthYear", { day: Number(d), month: month(Number(mo) - 1), year: y }), time: clock(Number(h), mi) });
}

/** "2026-11-24T13:05:00+08:00" → "today, 1:05pm", "yesterday, 9:30am", "22 Nov, 11:48am" or "22 Nov 2025, 11:48am". */
export function formatWhen(iso: string, now: Date = new Date()): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(iso);
  if (!m) return iso;
  const [, y, mo, d, h, mi] = m;
  const time = clock(Number(h), mi);
  const date = `${y}-${mo}-${d}`;
  if (date === sgDate(0, now)) return t("job.date.todayTime", { time });
  if (date === sgDate(-1, now)) return t("job.date.yesterdayTime", { time });
  const sameYear = y === sgDate(0, now).slice(0, 4);
  const day = sameYear ? t("job.date.dayMonth", { day: Number(d), month: month(Number(mo) - 1) }) : t("job.date.dayMonthYear", { day: Number(d), month: month(Number(mo) - 1), year: y });
  return t("job.date.dateTime", { date: day, time });
}

/** When the job's status last changed, for the progress bubble: "Since today, 1:05pm", "Cancelled 22 Nov, 11:48am", "Done …". */
export function jobStatusTime(job: Pick<CustomerJob, "status" | "statusChangedAt">, now: Date = new Date()): string {
  const when = formatWhen(job.statusChangedAt, now);
  return job.status === "CANCELLED" ? t("job.statusCancelled", { when }) : job.status === "COMPLETED" ? t("job.statusDone", { when }) : t("job.statusSince", { when });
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
export const JOB_STEPS = ["Posted", "Accepted", "Quote approved", "Done"] as const; // i18n-ok
/** The same steps in the language in use (JOB_STEPS stays English, as the source of truth). */
export const jobSteps = (): readonly string[] => [t("job.step.posted"), t("job.step.accepted"), t("job.step.quoteApproved"), t("job.step.done")];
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
      if (!mine && typeof job.offerCount === "number") return job.offerCount > 0 ? tn("job.wait.offers", job.offerCount) : t("job.wait.noOffers");
      return mine ? undefined : t("job.wait.open", { who: TRADES.find((x) => x.id === job.trade)?.withArticle ?? t("job.aHandyman") });
    case "ACCEPTED":
      if (visitStatus === "ON_THE_WAY") return mine ? t("job.wait.onWayMine") : t("job.wait.onWayCust", { trade });
      if (visitStatus === "ARRIVED") return mine ? t("job.wait.arrivedMine") : t("job.wait.arrivedCust", { trade });
      return mine ? t("job.wait.acceptedMine") : t("job.wait.acceptedCust", { trade });
    case "QUOTED":
      return mine ? t("job.wait.quotedMine") : t("job.wait.quotedCust");
    case "CONFIRMED":
      if (visitStatus === "ON_THE_WAY") return mine ? t("job.wait.confOnWayMine") : t("job.wait.confOnWayCust", { trade });
      if (visitStatus === "ARRIVED") return mine ? t("job.wait.confArrivedMine") : t("job.wait.confArrivedCust", { trade });
      return mine ? t("job.wait.confMine") : t("job.wait.confCust", { trade });
    case "IN_PROGRESS":
      return mine ? t("job.wait.progMine") : t("job.wait.progCust", { trade });
    case "DONE":
      return mine ? t("job.wait.doneMine") : t("job.wait.doneCust");
    default:
      return undefined;
  }
}

/** How long ago, in plain words: "Posted just now", "Posted 12 min ago", "Posted 3 hr ago", "Posted 2 days ago". */
export function postedAgo(iso: string, now: Date = new Date()): string {
  const minutes = Math.floor((now.getTime() - Date.parse(iso)) / 60_000);
  if (!Number.isFinite(minutes) || minutes < 1) return t("job.postedJustNow");
  if (minutes < 60) return t("job.postedMin", { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t("job.postedHr", { count: hours });
  return tn("job.postedDays", Math.floor(hours / 24));
}

/** How long a job has been open: "Just posted", "Open for 5 minutes", "Open for 2 hours", "Open for 1 day". */
export function openForText(iso: string, now: Date = new Date()): string {
  const minutes = Math.floor((now.getTime() - Date.parse(iso)) / 60_000);
  if (!Number.isFinite(minutes) || minutes < 1) return t("job.justPosted");
  if (minutes < 60) return tn("job.openMinutes", minutes);
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return tn("job.openHours", hours);
  return tn("job.openDays", Math.floor(hours / 24));
}

/** "12 plumbers can see your job" or "20 or more plumbers can see your job". Nothing when the count is hidden or zero. */
export function eligibleLine(trade: TradeId, count: number | null | undefined, orMore = false): string | undefined {
  if (count == null || count < 1) return undefined;
  return orMore ? t(`job.eligibleMore.${trade}`, { count }) : tn(`job.eligible.${trade}`, count);
}

/** "Arriving in about 15 min" while the handyman is on the way and gave an estimate; otherwise nothing. */
export function etaText(job: Pick<JobProgress, "visitStatus"> & { etaMinutes?: number | null }): string | undefined {
  return job.visitStatus === "ON_THE_WAY" && job.etaMinutes ? t("job.eta", { minutes: job.etaMinutes }) : undefined;
}

/** The progress bar's hold label: "Step 1 of 4 · Posted", or "Stopped at step 1 · Posted" once cancelled. */
export function jobStageLabel(job: Parameters<typeof jobStepIndex>[0]): string {
  const i = jobStepIndex(job);
  const steps = jobSteps();
  return job.status === "CANCELLED" ? t("job.stageStopped", { current: i + 1, name: steps[i] }) : t("job.stage", { current: i + 1, total: steps.length, name: steps[i] });
}

/** 100 → "S$1.00", 1000000 → "S$10,000.00". The same in every language; grouping comes from Intl, with a plain fallback. */
export function formatFee(cents: number): string {
  return money(cents);
}

export function tradeName(id: TradeId): string {
  return TRADES.find((t) => t.id === id)?.name ?? id;
}

/** "Urgent · now" or "Tomorrow, 9am – 12pm". */
export function whenLabel(job: Pick<CustomerJob, "urgency" | "scheduledDate" | "timeSlot">, now: Date = new Date()): string {
  if (job.urgency === "URGENT") return t("job.urgentNow");
  const day = job.scheduledDate ? dayLabel(job.scheduledDate, now) : t("job.date.scheduled");
  return job.timeSlot ? t("job.dayAndSlot", { day, slot: TIME_SLOT_LABELS[job.timeSlot] }) : day;
}

/**
 * "Handymen will see your job from Mon 23 Nov. You can still change or cancel it." for a scheduled job the
 * server holds back (`visibleToHandymenFrom`). Nothing when the field is absent (older server), null, or
 * not in the future: then handymen can already see it.
 */
export function visibleFromNote(from: string | null | undefined, now: Date = new Date()): string | undefined {
  if (!from || !/^\d{4}-\d{2}-\d{2}$/.test(from) || from <= sgDate(0, now)) return undefined;
  // Always weekday + date: "Today" or "Tomorrow" would be capitalised in the middle of the sentence.
  const d = new Date(`${from}T00:00:00Z`);
  return t("book.visibleFrom", { date: t("job.date.weekdayDayMonth", { weekday: weekday(d.getUTCDay()), day: d.getUTCDate(), month: month(d.getUTCMonth()) }) });
}

/** The same note while booking, before the server has the job: the day minus `openDaysBefore` (only when the server told us it). */
export function bookingVisibleFrom(scheduledDate: string | undefined, openDaysBefore: number | undefined): string | undefined {
  if (!scheduledDate || !openDaysBefore || openDaysBefore < 1) return undefined;
  return new Date(Date.parse(`${scheduledDate}T00:00:00Z`) - openDaysBefore * 86_400_000).toISOString().slice(0, 10);
}

export const photoCountText = (n: number) => tn("job.photoCount", n);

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
    if (job.visitStatus === "ON_THE_WAY") return { label: t("job.pill.onTheWay"), tone: "info", icon: "pin" };
    if (job.visitStatus === "ARRIVED") return { label: t("job.pill.arrived"), tone: "info", icon: "pin" };
  }
  switch (job.status) {
    case "OPEN":
      // Offers on and some waiting: that is the news for the customer (the handyman's side never sees a count).
      if (!mine && typeof job.offerCount === "number" && job.offerCount > 0) return { label: tn("job.pill.offers", job.offerCount), tone: "warning", icon: "alert" };
      return { label: mine ? t("job.pill.open") : t("job.pill.finding", { who: TRADES.find((x) => x.id === job.trade)?.withArticle ?? t("job.aHandyman") }), tone: "info", icon: "activity" };
    case "ACCEPTED":
      return { label: t("job.pill.accepted"), tone: "info", icon: "check" };
    case "QUOTED":
      return mine ? { label: t("job.pill.waitingApproval"), tone: "info", icon: "activity" } : { label: t("job.pill.quoteToApprove"), tone: "warning", icon: "alert" };
    case "CONFIRMED":
      return { label: t("job.pill.quoteApproved"), tone: "info", icon: "check" };
    case "IN_PROGRESS":
      return { label: t("job.pill.inProgress"), tone: "info", icon: "tool" };
    case "DONE":
      return mine ? { label: t("job.pill.awaitingConfirmation"), tone: "info", icon: "activity" } : { label: t("job.pill.confirmDone"), tone: "warning", icon: "alert" };
    case "COMPLETED":
      return { label: t("job.pill.done"), tone: "success", icon: "checkCircle" };
    case "CANCELLED":
      return { label: job.cancellation?.reasonCode === "EXPIRED" ? t("job.pill.expired") : t("job.pill.cancelled"), tone: "neutral", icon: "close" };
  }
}

/** Why a job ended, said to whoever is reading. */
export function cancellationMessage(job: Pick<JobProgress, "trade" | "cancellation">, side: JobSide = "CUSTOMER"): string {
  const trade = tradeName(job.trade).toLowerCase();
  const mine = side === "HANDYMAN";
  const by = job.cancellation?.by;
  switch (job.cancellation?.reasonCode) {
    case "ADMIN_CLOSED":
      return t("job.cancel.admin");
    case "EXPIRED":
      return mine ? t("job.cancel.expiredMine") : t("job.cancel.expiredCust");
    case "CUSTOMER_NOT_HOME":
      return mine ? t("job.cancel.notHomeMine") : t("job.cancel.notHomeCust", { trade });
    case "HANDYMAN_ACCOUNT_DELETED":
      return mine ? t("job.cancel.handymanDeletedMine") : t("job.cancel.handymanDeletedCust", { trade });
    case "CUSTOMER_ACCOUNT_DELETED":
      return mine ? t("job.cancel.customerDeletedMine") : t("job.cancel.customerDeletedCust");
    // One code for either side, so neither learns why. Whoever is reading, it's about the other one.
    case "ACCOUNT_UNAVAILABLE":
      return mine ? t("job.cancel.unavailableMine") : t("job.cancel.unavailableCust", { trade });
  }
  // Any reason this app doesn't know yet gets the general words.
  if (by === "CUSTOMER") return mine ? t("job.cancel.byCustomerMine") : t("job.cancel.byCustomerCust");
  return t("job.cancel.general");
}

/** "Sam Tan", their username without a full name, or that the account is gone. */
export function handymanName(h: Pick<JobHandyman, "fullName" | "username">): string {
  return h.fullName ?? h.username ?? t("job.handymanDeleted");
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
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const time = mi === "00" ? t(clockKeyShort(hour), { h: h12 }) : t(clockKey(hour), { h: h12, mm: mi });
  const date = iso.slice(0, 10);
  const day = date === sgDate(0, now) ? t("job.date.todayLower") : date === sgDate(1, now) ? t("job.date.tomorrowLower") : dayLabel(date, now);
  return t("job.date.dayAt", { day, time });
}

/** The waiting job's one line: when it is cancelled if nobody accepts. Never promises a handyman will come. */
export const expiryLine = (expiresDt: string, now: Date = new Date()) => t("job.expiryLine", { when: formatExpiry(expiresDt, now) });
