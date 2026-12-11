import type { HandymanJob } from "@/api/handymanJobs";
import type { CustomerJob, JobStatus } from "@/api/jobs";
import { t } from "@/i18n";
import type { JobPill } from "./jobFormat";
import { jobStatusPill, jobWaitingFor } from "./jobFormat";
import { waitsOnCustomer } from "./needsYou";

/** A job a handyman has taken and that isn't over: what the Active job panel is for, on either side. */
const ACTIVE: readonly JobStatus[] = ["ACCEPTED", "QUOTED", "CONFIRMED", "IN_PROGRESS", "DONE"];
export const isPinnable = (job: { status: JobStatus }): boolean => ACTIVE.includes(job.status);

/** Lower comes first: an answer is due, then the handyman is travelling, then work is under way, then the rest. */
function rank(job: CustomerJob): number {
  if (waitsOnCustomer(job)) return 0;
  if (job.visitStatus === "ON_THE_WAY" || job.visitStatus === "ARRIVED") return 1;
  return job.status === "IN_PROGRESS" ? 2 : 3;
}

export interface Pinned {
  job: CustomerJob;
  /** The other active jobs. */
  more: number;
}

/** The one job to pin, and how many other active jobs there are; undefined when none is active. */
export function pickPinned(jobs: readonly CustomerJob[]): Pinned | undefined {
  const active = jobs.filter(isPinnable);
  if (active.length === 0) return undefined;
  const changed = (j: CustomerJob) => Date.parse(j.statusChangedAt) || 0;
  const [job] = [...active].sort((a, b) => rank(a) - rank(b) || changed(b) - changed(a));
  return { job, more: active.length - 1 };
}

/** The card's pill: the job's own, unless a new time is the thing waiting for an answer. */
export function cardPill(job: CustomerJob): JobPill {
  if (job.actions.includes("ACCEPT_TIME") && !job.actions.includes("APPROVE_QUOTE") && !job.actions.includes("CONFIRM_DONE")) {
    return { label: t("jobpage.row.newTime"), tone: "warning", icon: "calendar" };
  }
  return jobStatusPill(job);
}

// ---- The handyman's side -------------------------------------------------------------------

/** The moves a handyman makes on a job they hold: when the server offers one, the ball is in their court. */
const HANDYMAN_MOVES: readonly HandymanJob["actions"][number][] = ["SEND_QUOTE", "ON_THE_WAY", "ARRIVED", "START", "DONE"];

/** The customer proposed a new time and is waiting for the handyman's answer: the one thing that gets the warning look. */
export const handymanMustAnswer = (job: Pick<HandymanJob, "actions">): boolean => job.actions.includes("ACCEPT_TIME");

/**
 * Lower comes first, on the same scale as the customer's: 0 an answer is due, 1 travelling or work
 * under way, 2 a move to make (send a quote, set off), 3 waiting on the customer.
 */
export function handymanRank(job: Pick<HandymanJob, "actions" | "visitStatus" | "status">): number {
  if (handymanMustAnswer(job)) return 0;
  if (job.visitStatus === "ON_THE_WAY" || job.visitStatus === "ARRIVED" || job.status === "IN_PROGRESS") return 1;
  return job.actions.some((a) => HANDYMAN_MOVES.includes(a)) ? 2 : 3;
}

/** The panel's pill for the handyman's job: the job's own, unless a new time waits for their answer. */
export function handymanPanelPill(job: HandymanJob): JobPill {
  if (handymanMustAnswer(job)) return { label: t("jobpage.row.newTime"), tone: "warning", icon: "calendar" };
  return jobStatusPill(job, "HANDYMAN");
}

/** What the handyman does next, in plain words. Never the address, the customer or a phone number. */
export function handymanNext(job: HandymanJob): string | undefined {
  if (handymanMustAnswer(job)) return t("pinned.mustAnswer");
  return jobWaitingFor(job, "HANDYMAN");
}

export type PanelJob = { side: "CUSTOMER"; job: CustomerJob } | { side: "HANDYMAN"; job: HandymanJob };

export interface Panel {
  pick: PanelJob;
  /** The other active jobs on the same side. */
  more: number;
  /** Something is waiting for this person's answer: warning look. */
  mustAct: boolean;
  /** Both lists have an active job, so the label says which one this is. */
  both: boolean;
}

/**
 * The one job for the panel across both of a person's roles. Each side's most pressing job is
 * picked as before; the lower rank (an answer due, then travelling or under way, ...) wins, and a
 * tie goes to the customer's booking. Undefined when neither side has an active job.
 */
export function pickPanel(customerJobs: readonly CustomerJob[], handymanJobs: readonly HandymanJob[]): Panel | undefined {
  const c = pickPinned(customerJobs);
  const active = handymanJobs.filter(isPinnable);
  const changed = (j: HandymanJob) => Date.parse(j.statusChangedAt) || 0;
  const h = [...active].sort((a, b) => handymanRank(a) - handymanRank(b) || changed(b) - changed(a))[0];
  const both = !!c && !!h;
  if (c && (!h || rank(c.job) <= handymanRank(h))) {
    return { pick: { side: "CUSTOMER", job: c.job }, more: c.more, mustAct: waitsOnCustomer(c.job), both };
  }
  if (!h) return undefined;
  return { pick: { side: "HANDYMAN", job: h }, more: active.length - 1, mustAct: handymanMustAnswer(h), both };
}

/** The small label above the title: which job this is, in the words of the role. */
export function panelLabel(side: PanelJob["side"], both: boolean): string {
  if (side === "CUSTOMER") return both ? t("pinned.yourBooking") : t("pinned.activeJob");
  return both ? t("pinned.yourJob") : t("pinned.yourJobInProgress");
}
