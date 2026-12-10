import type { JobEvent } from "@/api/jobs";
import { AppText } from "@/components";
import { Notice } from "@/features/auth/Notice";
import { useT } from "@/i18n";

const REASON_KEYS = {
  CANT_MAKE_IT: "panel.released.CANT_MAKE_IT",
  NOT_AS_DESCRIBED: "panel.released.NOT_AS_DESCRIBED",
  TOO_FAR: "panel.released.TOO_FAR",
} as const;

/**
 * The job is open again because its handyman left: they gave it up (with their reason and note), or
 * the system released it when their account was deleted or stopped being available.
 */
export function ReleasedNotice({ event, trade }: { event: JobEvent; trade: string }) {
  const { t } = useT();
  const bySystem = event.by === "SYSTEM";
  const reasonKey = !bySystem && event.reasonCode ? REASON_KEYS[event.reasonCode as keyof typeof REASON_KEYS] : undefined;
  const reason = reasonKey ? t(reasonKey) : undefined;
  const again = t("panel.released.again", { trade });
  return (
    <Notice tone="info" title={bySystem ? t("panel.released.systemTitle") : t("panel.released.gaveUpTitle")}>
      <AppText variant="sm">{reason ? `${reason} ${again}` : again}</AppText>
      {!bySystem && event.note ? <AppText variant="sm">{t("panel.released.theirNote", { note: event.note })}</AppText> : null}
    </Notice>
  );
}
