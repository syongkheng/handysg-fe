import type { JobEvent } from "@/api/jobs";
import { Notice } from "@/features/auth/Notice";
import { lastEvent } from "./events";

/** HandySG staff ended the job: their reason, which both sides see. Nothing if they didn't. */
export function StaffCloseNote({ events }: { events: readonly JobEvent[] }) {
  const end = lastEvent(events, "CONFIRMED", "CANCELLED");
  if (end?.reasonCode !== "ADMIN_CLOSED") return null;
  return (
    <Notice tone="info" title={end.type === "CONFIRMED" ? "HandySG staff closed this job as done" : "Why HandySG staff closed it"}>
      {end.note ?? "No reason was given."}
    </Notice>
  );
}
