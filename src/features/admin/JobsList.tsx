import { useCallback } from "react";
import { adminJobsApi, ADMIN_JOB_LIST_LIMIT, type AdminJob } from "@/api/adminJobs";
import type { JobStatus } from "@/api/jobs";
import { AppText, FilterChips, StatusPill } from "@/components";
import { formatWhen, tradeName } from "@/features/jobs/jobFormat.en";
import { useOpenOnce } from "@/hooks/useOpenOnce";
import { AdminLoadState } from "./AdminLoadState";
import { AdminRow } from "./AdminRow";
import { adminJobPill, personName } from "./adminWording";
import { useAdminData } from "./useAdminData";

export type JobFilter = JobStatus | "ALL";
const FILTERS: readonly { value: JobFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "OPEN", label: "Open" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "DONE", label: "Done" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
];

export function AdminJobsList({ filter, onFilter }: { filter: JobFilter; onFilter: (f: JobFilter) => void }) {
  const open = useOpenOnce();
  const { data, failure, reload } = useAdminData(
    useCallback((token: string | null, signal: AbortSignal) => adminJobsApi.jobs(filter === "ALL" ? undefined : filter, token, signal), [filter]),
  );
  return (
    <>
      <FilterChips label="Job status" options={FILTERS} value={filter} onChange={onFilter} />
      <AdminLoadState list what="jobs" loaded={!!data} failure={failure} reload={reload} />
      {data?.length === 0 ? <AppText tone="textMuted">No jobs here.</AppText> : null}
      {data?.map((job) => (
        <Row key={job.id} job={job} onPress={() => open({ pathname: "/admin/job/[id]", params: { id: job.id } })} />
      ))}
      {(data?.length ?? 0) >= ADMIN_JOB_LIST_LIMIT ? (
        <AppText variant="xs" tone="textMuted">{`Showing the ${ADMIN_JOB_LIST_LIMIT} most recently changed. There may be more.`}</AppText>
      ) : null}
    </>
  );
}

function Row({ job, onPress }: { job: AdminJob; onPress: () => void }) {
  const pill = adminJobPill(job);
  const title = `${tradeName(job.trade)} job${job.urgency === "URGENT" ? " · urgent" : ""}`;
  const people = `${personName(job.customer)} · ${job.handyman ? job.handyman.username : "no handyman"}`;
  const meta = `${people} · Changed ${formatWhen(job.statusChangedAt)}`;
  const reports = job.openReports ? `${job.openReports} open ${job.openReports === 1 ? "report" : "reports"}` : undefined;
  const extra = [reports, job.handyman?.suspended ? "Handyman suspended" : undefined, job.verifiedAt ? "Checked" : undefined].filter(Boolean);
  return (
    <AdminRow title={title} meta={meta} label={[title, meta, pill.label, ...extra].join(". ")} onPress={onPress}>
      <StatusPill label={pill.label} tone={pill.tone} icon={pill.icon} />
      {reports ? <StatusPill label={reports} tone="warning" icon="alert" /> : null}
      {job.handyman?.suspended ? <StatusPill label="Handyman suspended" tone="neutral" icon="lock" /> : null}
      {job.verifiedAt ? <StatusPill label="Checked" tone="success" icon="shield" /> : null}
    </AdminRow>
  );
}
