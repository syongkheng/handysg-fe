import { useCallback } from "react";
import { adminSupportApi, ADMIN_SUPPORT_LIST_LIMIT } from "@/api/adminSupport";
import type { SupportStatus } from "@/api/support";
import { AppText, FilterChips, StatusPill } from "@/components";
import { formatWhen } from "@/features/jobs/jobFormat.en";
import { useOpenOnce } from "@/hooks/useOpenOnce";
import { AdminLoadState } from "./AdminLoadState";
import { AdminRow } from "./AdminRow";
import { AGED_LABEL, PRIORITY_LABEL, SUPPORT_FILTERS, supportCategory, supportPill, supportWho } from "./supportWording";
import { useAdminData } from "./useAdminData";

/** Support requests for staff: the queue (Open) in the server's order, then Replied and Closed. Every load is audited. */
export function AdminSupportList({ filter, onFilter }: { filter: SupportStatus; onFilter: (f: SupportStatus) => void }) {
  const open = useOpenOnce();
  const { data, failure, reload } = useAdminData(useCallback((token: string | null, signal: AbortSignal) => adminSupportApi.list(filter, token, signal).then((r) => r.items), [filter]));
  return (
    <>
      <FilterChips label="Support status" options={SUPPORT_FILTERS} value={filter} onChange={onFilter} />
      {failure?.kind === "notFound" ? (
        <AppText tone="textMuted">Support requests are switched off.</AppText>
      ) : (
        <AdminLoadState list what="support requests" loaded={!!data} failure={failure} reload={reload} />
      )}
      {data?.length === 0 ? <AppText tone="textMuted">{`No ${filter.toLowerCase()} support requests.`}</AppText> : null}
      {data?.map((r) => {
        const title = supportCategory(r.category);
        const meta = `${supportWho(r)} · waiting since ${formatWhen(r.waitingSince)}`;
        const pill = supportPill(r.status);
        const flags = [r.aged ? AGED_LABEL : null, r.priority ? PRIORITY_LABEL : null].filter(Boolean).join(". ");
        return (
          <AdminRow key={r.id} title={title} meta={meta} label={`${title}. ${meta}. ${pill.label}${flags ? `. ${flags}` : ""}`} onPress={() => open({ pathname: "/admin/support/[id]", params: { id: r.id } })}>
            <StatusPill label={pill.label} tone={pill.tone} />
            {r.aged ? <StatusPill label={AGED_LABEL} tone="warning" icon="alert" /> : null}
            {r.priority ? <StatusPill label={PRIORITY_LABEL} tone="neutral" /> : null}
          </AdminRow>
        );
      })}
      {(data?.length ?? 0) >= ADMIN_SUPPORT_LIST_LIMIT ? <AppText variant="xs" tone="textMuted">{`Showing ${ADMIN_SUPPORT_LIST_LIMIT} requests. There may be more.`}</AppText> : null}
    </>
  );
}
