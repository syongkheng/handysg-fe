import { View } from "react-native";
import { AppText } from "@/components";
import type { CustomerJob } from "@/api/jobs";
import { useT } from "@/i18n";
import { space } from "@/theme";
import { eligibleLine, expiryLine, openForText, visibleFromNote } from "./jobFormat";

/**
 * What a customer sees under the timeline while the job is OPEN: how many handymen can see it (only
 * when the server says so; it hides small numbers), how long it has been open, and when it cancels
 * itself. Never promises anyone will come. Shown only while OPEN; the live refresh redraws it.
 */
export function WaitingCard({ job, now }: { job: Pick<CustomerJob, "status" | "trade" | "openSince" | "visibleToHandymenFrom" | "eligibleHandymen" | "eligibleHandymenOrMore" | "expiresDt">; now?: Date }) {
  useT(); // redraw when the language changes
  if (job.status !== "OPEN") return null;
  const seen = eligibleLine(job.trade, job.eligibleHandymen, job.eligibleHandymenOrMore);
  const open = job.openSince ? openForText(job.openSince, now) : undefined;
  const hidden = visibleFromNote(job.visibleToHandymenFrom, now);
  if (!seen && !open && !job.expiresDt && !hidden) return null;
  return (
    <View style={{ gap: space[1] }}>
      {hidden ? <AppText weight={600}>{hidden}</AppText> : null}
      {seen ? <AppText weight={600}>{seen}</AppText> : null}
      {open ? <AppText tone="textMuted">{open}</AppText> : null}
      {job.expiresDt ? <AppText>{expiryLine(job.expiresDt, now)}</AppText> : null}
    </View>
  );
}
