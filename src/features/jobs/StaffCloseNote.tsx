import type { JobEvent } from "@/api/jobs";
import { Notice } from "@/features/auth/Notice";
import { useT } from "@/i18n";
import { lastEvent } from "./events";

/** HandySG staff ended the job: their reason, which both sides see. Nothing if they didn't. */
export function StaffCloseNote({ events }: { events: readonly JobEvent[] }) {
  const { t } = useT();
  const end = lastEvent(events, "CONFIRMED", "CANCELLED");
  if (end?.reasonCode !== "ADMIN_CLOSED") return null;
  return (
    <Notice tone="info" title={end.type === "CONFIRMED" ? t("panel.staff.closedDone") : t("panel.staff.whyClosed")}>
      {end.note ?? t("panel.staff.noReason")}
    </Notice>
  );
}
