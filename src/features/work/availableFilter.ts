import { t } from "@/i18n";
import type { AvailableJob } from "@/api/handymanJobs";
import { sgDate } from "@/features/jobs/jobFormat";

export type AvailableFilter = "ALL" | "URGENT" | "TODAY";

export const AVAILABLE_FILTERS: readonly { value: AvailableFilter; readonly label: string }[] = [
  { value: "ALL", get label() { return t("work.filterAll"); } },
  { value: "URGENT", get label() { return t("work.filterUrgent"); } },
  { value: "TODAY", get label() { return t("work.filterToday"); } },
];

/** Urgent jobs are for now, so "Today" holds them too, with the scheduled ones booked for today. The order stays the server's. */
export function filterAvailable(jobs: readonly AvailableJob[], filter: AvailableFilter, now: Date = new Date()): AvailableJob[] {
  if (filter === "URGENT") return jobs.filter((j) => j.urgency === "URGENT");
  if (filter === "TODAY") return jobs.filter((j) => j.urgency === "URGENT" || j.scheduledDate === sgDate(0, now));
  return [...jobs];
}

/** What an empty filter says. */
export const EMPTY_FILTER_TEXT: Record<Exclude<AvailableFilter, "ALL">, { readonly title: string; readonly body: string }> = {
  URGENT: { get title() { return t("work.noUrgentTitle"); }, get body() { return t("work.chooseAll"); } },
  TODAY: { get title() { return t("work.noTodayTitle"); }, get body() { return t("work.chooseAll"); } },
};
