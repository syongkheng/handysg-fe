import type { CustomerJob, JobStatus } from "@/api/jobs";
import type { JobPill } from "./jobFormat";
import { jobStatusPill } from "./jobFormat";
import { waitsOnCustomer } from "./needsYou";

/** A job a handyman has taken and that isn't over: what the pinned card is for. */
const ACTIVE: readonly JobStatus[] = ["ACCEPTED", "QUOTED", "CONFIRMED", "IN_PROGRESS", "DONE"];
export const isPinnable = (job: Pick<CustomerJob, "status">): boolean => ACTIVE.includes(job.status);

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
    return { label: "New time to answer", tone: "warning", icon: "calendar" };
  }
  return jobStatusPill(job);
}
