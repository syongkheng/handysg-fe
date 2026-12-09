import type { CustomerAction, CustomerJob } from "@/api/jobs";

/** What only the customer can answer: a quote, "is it done?" or a new time. */
const CUSTOMER_ANSWERS: readonly CustomerAction[] = ["APPROVE_QUOTE", "CONFIRM_DONE", "ACCEPT_TIME"];

/** Something is waiting for the customer's answer. The server decides what they can do; this only reads it. */
export const waitsOnCustomer = (job: Pick<CustomerJob, "actions">): boolean => job.actions.some((a) => CUSTOMER_ANSWERS.includes(a));

/** The customer has something to act on: an answer is due or a message is unread. */
export const needsCustomer = (job: Pick<CustomerJob, "actions" | "unreadMessages">): boolean => waitsOnCustomer(job) || job.unreadMessages > 0;

/** How many jobs need the customer (jobs, not messages), for the Jobs tab badge. */
export const jobsNeedingYou = (jobs: readonly Pick<CustomerJob, "actions" | "unreadMessages">[]): number => jobs.filter(needsCustomer).length;

/** "Jobs, 2 need you": the Jobs tab's accessible name. */
export const jobsTabLabel = (count: number): string => (count > 0 ? `Jobs, ${count} ${count === 1 ? "needs" : "need"} you` : "Jobs");

/** The badge's text: 99+ above 99. */
export const badgeText = (count: number): string => (count > 99 ? "99+" : String(count));
