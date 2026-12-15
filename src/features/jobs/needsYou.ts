import type { CustomerAction, CustomerJob } from "@/api/jobs";
import { isFinished } from "./jobFormat";

/** What only the customer can answer: a quote, "is it done?", a new time, or (offers on) offers to choose from. */
const CUSTOMER_ANSWERS: readonly CustomerAction[] = ["APPROVE_QUOTE", "CONFIRM_DONE", "ACCEPT_TIME"];

/** Something is waiting for the customer's answer. The server decides what they can do; this only reads it. */
export const waitsOnCustomer = (job: { actions: readonly string[] } & Partial<Pick<CustomerJob, "status" | "offerCount">>): boolean =>
  job.actions.some((a) => (CUSTOMER_ANSWERS as readonly string[]).includes(a)) || ((job.offerCount ?? 0) > 0 && job.status === "OPEN");

/** The customer has something to act on: an answer is due or a message is unread (a finished job's thread can't be answered). */
export const needsCustomer = (job: Pick<CustomerJob, "actions" | "unreadMessages" | "status"> & Partial<Pick<CustomerJob, "offerCount">>): boolean =>
  waitsOnCustomer(job) || (job.unreadMessages > 0 && !isFinished(job.status));

/** How many jobs need the customer (jobs, not messages), for the Jobs tab badge. */
export const jobsNeedingYou = (jobs: readonly (Pick<CustomerJob, "actions" | "unreadMessages" | "status"> & Partial<Pick<CustomerJob, "offerCount">>)[]): number => jobs.filter(needsCustomer).length;

/** "Jobs, 2 need you": the Jobs tab's accessible name. */
export const jobsTabLabel = (count: number): string => (count > 0 ? `Jobs, ${count} ${count === 1 ? "needs" : "need"} you` : "Jobs");

/** The badge's text: 99+ above 99. */
export const badgeText = (count: number): string => (count > 99 ? "99+" : String(count));
