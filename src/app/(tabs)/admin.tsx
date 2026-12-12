import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { APPLICATION_LIST_LIMIT } from "@/api/admin";
import type { LicenceStatus } from "@/api/handyman";
import type { ReportStatus } from "@/api/reports";
import type { SupportStatus } from "@/api/support";
import { AppText, Button, FilterChips, Screen, SkeletonList } from "@/components";
import { AdminOnly } from "@/features/admin/AdminOnly";
import { ApplicationRow } from "@/features/admin/ApplicationRow";
import { AdminJobsList, type JobFilter } from "@/features/admin/JobsList";
import { AdminReportsList } from "@/features/admin/ReportsList";
import { AdminSupportList } from "@/features/admin/SupportList";
import { STATUS_FILTERS, StatusFilter } from "@/features/admin/StatusFilter";
import { useAdminApplications } from "@/features/admin/useAdminApplications";
import { Notice } from "@/features/auth/Notice";

type Section = "applications" | "jobs" | "reports" | "support";
const SECTIONS: readonly { value: Section; label: string }[] = [
  { value: "applications", label: "Applications" },
  { value: "jobs", label: "Jobs" },
  { value: "reports", label: "Reports" },
  { value: "support", label: "Support" },
];

/**
 * The admin's tab: handyman applications, jobs, problem reports and support requests. Only the section being looked at
 * is mounted, so only it loads (every load is audited). Only admins get the tab; the page also guards itself.
 */
export default function AdminScreen() {
  return (
    <Screen edges={["top", "left", "right"]}>
      <AppText variant="2xl" accessibilityRole="header">
        Admin
      </AppText>
      <AdminOnly>
        <Sections />
      </AdminOnly>
    </Screen>
  );
}

function Sections() {
  const [section, setSection] = useState<Section>("applications");
  const [jobFilter, setJobFilter] = useState<JobFilter>("ALL");
  const [reportFilter, setReportFilter] = useState<ReportStatus>("OPEN");
  const [supportFilter, setSupportFilter] = useState<SupportStatus>("OPEN");
  return (
    <>
      <FilterChips label="Section" options={SECTIONS} value={section} onChange={setSection} />
      {section === "applications" ? <Applications /> : section === "jobs" ? <AdminJobsList filter={jobFilter} onFilter={setJobFilter} /> : section === "reports" ? <AdminReportsList filter={reportFilter} onFilter={setReportFilter} /> : <AdminSupportList filter={supportFilter} onFilter={setSupportFilter} />}
    </>
  );
}

function Applications() {
  const [filter, setFilter] = useState<LicenceStatus>("PENDING");
  const list = useAdminApplications(filter);
  const router = useRouter();
  // One page per tap: a double tap would otherwise stack two (and record two views).
  const opening = useRef(false);
  useFocusEffect(
    useCallback(() => {
      opening.current = false;
    }, []),
  );
  function open(id: string) {
    if (opening.current) return;
    opening.current = true;
    router.push({ pathname: "/admin/[id]", params: { id } });
  }
  if (list.status === "refused") return <Notice title="Couldn’t load applications">{list.message}</Notice>;
  const label = STATUS_FILTERS.find((f) => f.value === filter)!.label.toLowerCase();

  return (
    <>
      <AppText variant="md" weight={600} accessibilityRole="header">
        Handyman applications
      </AppText>
      <StatusFilter value={filter} onChange={setFilter} />
      {list.status === "loading" ? <SkeletonList label="Loading applications" /> : null}
      {list.status === "error" ? (
        <>
          <Notice title="Couldn’t load applications">{list.message}</Notice>
          <Button label="Try again" variant="secondary" onPress={list.reload} />
        </>
      ) : null}
      {list.status === "done" ? (
        <>
          {list.applications.length === 0 ? <AppText tone="textMuted">{`No ${label} applications.`}</AppText> : null}
          {list.applications.map((a) => (
            <ApplicationRow key={a.id} application={a} onPress={() => open(a.id)} />
          ))}
          {list.applications.length >= APPLICATION_LIST_LIMIT ? (
            <AppText variant="xs" tone="textMuted">
              {`Showing the ${APPLICATION_LIST_LIMIT} ${filter === "PENDING" ? "oldest" : "newest"} ${label} applications. There may be more.`}
            </AppText>
          ) : null}
        </>
      ) : null}
    </>
  );
}
