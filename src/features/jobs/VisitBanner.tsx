import type { CustomerJob } from "@/api/jobs";
import { Notice } from "@/features/auth/Notice";
import { LiveLocationCard } from "@/features/tracking/LiveLocationCard";
import { lastEvent } from "./events";
import { formatWhen, handymanName, tradeName } from "./jobFormat";

/** What the handyman is doing right now, in a sentence. The arrival time is their own estimate, and says so. */
export function VisitBanner({ job }: { job: CustomerJob }) {
  const who = job.handyman ? handymanName(job.handyman) : `Your ${tradeName(job.trade).toLowerCase()}`;
  const travelling = job.status === "ACCEPTED" || job.status === "QUOTED" || job.status === "CONFIRMED";
  const since = job.visitStatusChangedAt ? `Since ${formatWhen(job.visitStatusChangedAt)}.` : "";

  if (travelling && job.visitStatus === "ON_THE_WAY") {
    const estimate = job.etaMinutes ? `About ${job.etaMinutes} min, by their own estimate. ` : "";
    return (
      <>
        <Notice tone="info" title={`${who} is on the way`}>
          {`${estimate}${since}`.trim() || "They’ve set off."}
        </Notice>
        <LiveLocationCard job={job} who={who} />
      </>
    );
  }
  if (travelling && job.visitStatus === "ARRIVED") {
    return (
      <Notice tone="info" title={`${who} has arrived`}>
        {since || "They’re at your address."}
      </Notice>
    );
  }
  const sentBack = job.status === "IN_PROGRESS" ? lastEvent(job.events, "NOT_DONE", "DONE") : undefined;
  if (sentBack?.type === "NOT_DONE") {
    return (
      <Notice tone="info" title="You said it isn’t finished">
        {`It’s back with ${who} to finish.`}
      </Notice>
    );
  }
  return null;
}
