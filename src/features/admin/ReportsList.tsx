import { useCallback } from "react";
import { adminJobsApi, ADMIN_JOB_LIST_LIMIT } from "@/api/adminJobs";
import type { ReportStatus } from "@/api/reports";
import { AppText, FilterChips, StatusPill } from "@/components";
import { formatWhen, tradeName } from "@/features/jobs/jobFormat.en";
import { inEnglish } from "@/i18n";
import { categoryTitle } from "@/features/report/categories";
import { useOpenOnce } from "@/hooks/useOpenOnce";
import { AdminLoadState } from "./AdminLoadState";
import { AdminRow } from "./AdminRow";
import { personName, reportPill } from "./adminWording";
import { useAdminData } from "./useAdminData";

const FILTERS: readonly { value: ReportStatus; label: string }[] = [
  { value: "OPEN", label: "Open" },
  { value: "RESOLVED", label: "Resolved" },
];

export function AdminReportsList({ filter, onFilter }: { filter: ReportStatus; onFilter: (f: ReportStatus) => void }) {
  const open = useOpenOnce();
  const { data, failure, reload } = useAdminData(useCallback((token: string | null, signal: AbortSignal) => adminJobsApi.reports(filter, token, signal), [filter]));
  return (
    <>
      <FilterChips label="Report status" options={FILTERS} value={filter} onChange={onFilter} />
      <AdminLoadState list what="reports" loaded={!!data} failure={failure} reload={reload} />
      {data?.length === 0 ? <AppText tone="textMuted">{`No ${filter.toLowerCase()} reports.`}</AppText> : null}
      {data?.map((r) => {
        const title = inEnglish(() => categoryTitle(r.category, r.reporterRole));
        const meta = `${tradeName(r.trade)} job · from the ${r.reporterRole.toLowerCase()}, ${personName(r.reporter)} · ${formatWhen(r.createdAt)}`;
        const pill = reportPill(r.status);
        return (
          <AdminRow key={r.id} title={title} meta={meta} label={`${title}. ${meta}. ${pill.label}`} onPress={() => open({ pathname: "/admin/report/[id]", params: { id: r.id } })}>
            <StatusPill label={pill.label} tone={pill.tone} icon={pill.icon} />
          </AdminRow>
        );
      })}
      {(data?.length ?? 0) >= ADMIN_JOB_LIST_LIMIT ? (
        <AppText variant="xs" tone="textMuted">{`Showing ${ADMIN_JOB_LIST_LIMIT} reports. There may be more.`}</AppText>
      ) : null}
    </>
  );
}
