import type { AdminJob, Person } from "@/api/adminJobs";
import type { JobEvent, JobEventType, JobParty } from "@/api/jobs";
import type { ReportStatus } from "@/api/reports";
import type { JobPill } from "@/features/jobs/jobFormat";

/** A job's status in staff words: neither side's. */
export function adminJobPill(job: Pick<AdminJob, "status" | "visitStatus">): JobPill {
  if (job.status === "ACCEPTED" || job.status === "CONFIRMED") {
    if (job.visitStatus === "ON_THE_WAY") return { label: "On the way", tone: "info", icon: "pin" };
    if (job.visitStatus === "ARRIVED") return { label: "Arrived", tone: "info", icon: "pin" };
  }
  switch (job.status) {
    case "OPEN":
      return { label: "Open", tone: "info", icon: "activity" };
    case "ACCEPTED":
      return { label: "Accepted", tone: "info", icon: "check" };
    case "QUOTED":
      return { label: "Quoted", tone: "info", icon: "activity" };
    case "CONFIRMED":
      return { label: "Quote approved", tone: "info", icon: "check" };
    case "IN_PROGRESS":
      return { label: "In progress", tone: "info", icon: "tool" };
    case "DONE":
      return { label: "Awaiting customer", tone: "warning", icon: "alert" };
    case "COMPLETED":
      return { label: "Completed", tone: "success", icon: "checkCircle" };
    case "CANCELLED":
      return { label: "Cancelled", tone: "neutral", icon: "close" };
  }
}

export const reportPill = (status: ReportStatus): JobPill =>
  status === "OPEN" ? { label: "Open", tone: "warning", icon: "alert" } : { label: "Resolved", tone: "success", icon: "checkCircle" };

export const personName = (p: Person): string => p?.username ?? "Account deleted";

const EVENTS: Record<JobEventType, string> = {
  ACCEPTED: "Accepted",
  QUOTE_SENT: "Quote sent",
  QUOTE_APPROVED: "Quote approved",
  QUOTE_DECLINED: "Quote declined",
  ON_THE_WAY: "On the way",
  ARRIVED: "Arrived",
  STARTED: "Work started",
  DONE: "Marked done",
  CONFIRMED: "Confirmed done",
  NOT_DONE: "Said it isn’t finished",
  CANCELLED: "Cancelled",
  RELEASED: "Released",
  EXPIRED: "Expired",
  PASSED: "Passed",
  TIME_PROPOSED: "New time proposed",
  TIME_ACCEPTED: "New time accepted",
  TIME_DECLINED: "New time declined",
  TIME_WITHDRAWN: "New time withdrawn",
};

const BY: Record<JobParty, string> = { CUSTOMER: "customer", HANDYMAN: "handyman", SYSTEM: "HandySG" };

/** "Released · by HandySG · account unavailable". */
export function eventLine(e: Pick<JobEvent, "type" | "by" | "reasonCode">): string {
  const reason = e.reasonCode === "ADMIN_CLOSED" ? "closed by staff" : e.reasonCode?.toLowerCase().replace(/_/g, " ");
  return [EVENTS[e.type] ?? "Updated", `by ${BY[e.by]}`, reason].filter(Boolean).join(" · ");
}
