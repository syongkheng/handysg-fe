import type { CustomerJob } from "@/api/jobs";
import { Notice } from "@/features/auth/Notice";
import { LiveLocationCard } from "@/features/tracking/LiveLocationCard";
import { useT } from "@/i18n";
import { lastEvent } from "./events";
import { formatWhen, handymanName, tradeName } from "./jobFormat";

/** What the handyman is doing right now, in a sentence. The arrival time is their own estimate, and says so. */
export function VisitBanner({ job }: { job: CustomerJob }) {
  const { t } = useT();
  const who = job.handyman ? handymanName(job.handyman) : t("panel.yourTradeCap", { trade: tradeName(job.trade).toLowerCase() });
  const travelling = job.status === "ACCEPTED" || job.status === "QUOTED" || job.status === "CONFIRMED";
  const since = job.visitStatusChangedAt ? t("panel.visit.since", { when: formatWhen(job.visitStatusChangedAt) }) : "";

  if (travelling && job.visitStatus === "ON_THE_WAY") {
    const estimate = job.etaMinutes ? `${t("panel.visit.estimate", { min: String(job.etaMinutes) })} ` : "";
    return (
      <>
        <Notice tone="info" title={t("panel.visit.onWay", { who })}>
          {`${estimate}${since}`.trim() || t("panel.visit.setOff")}
        </Notice>
        <LiveLocationCard job={job} who={who} />
      </>
    );
  }
  if (travelling && job.visitStatus === "ARRIVED") {
    return (
      <Notice tone="info" title={t("panel.visit.arrived", { who })}>
        {since || t("panel.visit.atAddress")}
      </Notice>
    );
  }
  const sentBack = job.status === "IN_PROGRESS" ? lastEvent(job.events, "NOT_DONE", "DONE") : undefined;
  if (sentBack?.type === "NOT_DONE") {
    return (
      <Notice tone="info" title={t("panel.visit.notFinished")}>
        {t("panel.visit.backWith", { who })}
      </Notice>
    );
  }
  return null;
}
