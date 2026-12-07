import { api } from "./client";
import type { JobSide } from "@/features/jobs/jobFormat";

export type ReportCategory = "NO_SHOW" | "QUALITY" | "PRICE" | "BEHAVIOUR" | "SAFETY" | "OTHER";
export type ReportStatus = "OPEN" | "RESOLVED";

/** The backend's limits on what's written in a report. */
export const REPORT_DETAILS_MIN = 10;
export const REPORT_DETAILS_MAX = 1000;

const path = (side: JobSide, jobId: string) => `${side === "HANDYMAN" ? "/handyman" : ""}/jobs/${encodeURIComponent(jobId)}/reports`;

/** Reporting a problem with a job to HandySG. Only staff see the details. */
export const reportsApi = {
  /** 409 "report_open" while an earlier one of mine is unresolved. */
  send: (side: JobSide, jobId: string, category: ReportCategory, details: string, token: string | null) =>
    api.post<{ id: string; status: ReportStatus; createdAt: string }>(path(side, jobId), { category, details }, { token }),
};
