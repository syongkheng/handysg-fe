import { api } from "./client";
import type { Cancellation, JobEvent, JobStatus, JobUrgency, Quote, TimeSlot, VisitStatus } from "./jobs";
import type { ReportCategory, ReportStatus } from "./reports";
import type { JobSide } from "@/features/jobs/jobFormat";
import type { TradeId } from "@/features/home/trades";

/** The most one list request returns. */
export const ADMIN_JOB_LIST_LIMIT = 50;
/** The backend's limits on a closing reason and a resolution note. */
export const ADMIN_NOTE_MIN = 10;
export const ADMIN_NOTE_MAX = 500;

/** Null where there's no one, or the account has been deleted. */
export type Person = { id: string; username: string } | null;

export interface AdminJob {
  id: string;
  trade: TradeId;
  urgency: JobUrgency;
  status: JobStatus;
  visitStatus: VisitStatus;
  createdAt: string;
  statusChangedAt: string;
  customer: Person;
  handyman: (NonNullable<Person> & { suspended: boolean }) | null;
  openReports: number;
  /** When staff recorded the finished job as checked. */
  verifiedAt: string | null;
}

export type AdminJobAction = "CLOSE" | "VERIFY";

/** One job opened by staff. Never any address. */
export interface AdminJobDetail extends AdminJob {
  /** Contact details hidden. */
  description: string;
  area: string;
  scheduledDate: string | null;
  timeSlot: TimeSlot | null;
  callOutFeeCents: number;
  cancellation: Cancellation | null;
  quotes: Quote[];
  events: JobEvent[];
  reports: { id: string; status: ReportStatus; category: ReportCategory; createdAt: string; reporterRole: JobSide }[];
  actions: AdminJobAction[];
}

export type CloseOutcome = "COMPLETED" | "CANCELLED";

export interface AdminReport {
  id: string;
  jobId: string;
  trade: TradeId;
  category: ReportCategory;
  status: ReportStatus;
  createdAt: string;
  reporter: Person;
  reporterRole: JobSide;
  resolvedAt: string | null;
}

export interface AdminReportDetail extends AdminReport {
  /** Null once the reporter has deleted their account. */
  details: string | null;
  other: Person;
  resolutionNote: string | null;
}

const job = (id: string) => `/admin/jobs/${encodeURIComponent(id)}`;
const report = (id: string) => `/admin/reports/${encodeURIComponent(id)}`;

/** Jobs and problem reports, for admins. Every look is audited, as for applications: no polling or prefetching. */
export const adminJobsApi = {
  /** Latest status change first. */
  jobs: (status: JobStatus | undefined, token: string | null, signal?: AbortSignal) => api.get<AdminJob[]>(`/admin/jobs${status ? `?status=${status}` : ""}`, { token, signal }),
  job: (id: string, token: string | null, signal?: AbortSignal) => api.get<AdminJobDetail>(job(id), { token, signal }),
  /** The reason is shown to both the customer and the handyman. 409 "job_state_changed". */
  close: (id: string, outcome: CloseOutcome, reason: string, token: string | null) => api.post<AdminJobDetail>(`${job(id)}/close`, { outcome, reason }, { token }),
  /** A completed job only: "checked, no issues". */
  verify: (id: string, token: string | null) => api.post<AdminJobDetail>(`${job(id)}/verify`, undefined, { token }),
  reports: (status: ReportStatus, token: string | null, signal?: AbortSignal) => api.get<AdminReport[]>(`/admin/reports?status=${status}`, { token, signal }),
  report: (id: string, token: string | null, signal?: AbortSignal) => api.get<AdminReportDetail>(report(id), { token, signal }),
  /** The note is internal; the reporter only sees it in their data export. */
  resolve: (id: string, note: string, token: string | null) => api.post<AdminReportDetail>(`${report(id)}/resolve`, { note }, { token }),
};
