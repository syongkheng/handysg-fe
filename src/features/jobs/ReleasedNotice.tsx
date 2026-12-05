import type { JobEvent } from "@/api/jobs";
import { AppText } from "@/components";
import { Notice } from "@/features/auth/Notice";

const REASONS: Record<string, string> = {
  CANT_MAKE_IT: "They can’t make it.",
  NOT_AS_DESCRIBED: "They say the job isn’t as described.",
  TOO_FAR: "They say it’s too far.",
};

/**
 * The job is open again because its handyman left: they gave it up (with their reason and note), or
 * the system released it when their account was deleted or stopped being available.
 */
export function ReleasedNotice({ event, trade }: { event: JobEvent; trade: string }) {
  const bySystem = event.by === "SYSTEM";
  const reason = !bySystem && event.reasonCode ? REASONS[event.reasonCode] : undefined;
  const again = `It’s open again for another ${trade}.`;
  return (
    <Notice tone="info" title={bySystem ? "Your handyman is no longer available" : "Your handyman had to give up this job"}>
      <AppText variant="sm">{reason ? `${reason} ${again}` : again}</AppText>
      {!bySystem && event.note ? <AppText variant="sm">{`Their note: “${event.note}”`}</AppText> : null}
    </Notice>
  );
}
