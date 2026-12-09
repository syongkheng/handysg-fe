import type { AvailableJob } from "@/api/handymanJobs";
import { sgDate } from "@/features/jobs/jobFormat";

export type AvailableFilter = "ALL" | "URGENT" | "TODAY";

export const AVAILABLE_FILTERS: readonly { value: AvailableFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "URGENT", label: "Urgent" },
  { value: "TODAY", label: "Today" },
];

/** Urgent jobs are for now, so "Today" holds them too, with the scheduled ones booked for today. The order stays the server's. */
export function filterAvailable(jobs: readonly AvailableJob[], filter: AvailableFilter, now: Date = new Date()): AvailableJob[] {
  if (filter === "URGENT") return jobs.filter((j) => j.urgency === "URGENT");
  if (filter === "TODAY") return jobs.filter((j) => j.urgency === "URGENT" || j.scheduledDate === sgDate(0, now));
  return [...jobs];
}

/** What an empty filter says. */
export const EMPTY_FILTER_TEXT: Record<Exclude<AvailableFilter, "ALL">, { title: string; body: string }> = {
  URGENT: { title: "No urgent jobs right now", body: "Choose All to see every open job." },
  TODAY: { title: "No jobs for today", body: "Choose All to see every open job." },
};
