import { AppText } from "@/components";
import { useT } from "@/i18n";
import { Notice } from "@/features/auth/Notice";
import { useUnfinishedJobs } from "./useUnfinishedJobs";

/** What deleting the account does to jobs still under way. Nothing when we know there are none. */
export function LiveJobsWarning() {
  const found = useUnfinishedJobs();
  const { t, tn } = useT();
  if (found && found.posted === 0 && found.accepted === 0) return null;
  const lines = found
    ? [
        found.posted > 0 ? tn("account.live.posted", found.posted) : undefined,
        found.accepted === undefined
          ? t("account.live.acceptedUnknown")
          : found.accepted > 0
            ? tn("account.live.accepted", found.accepted)
            : undefined,
      ].filter((line) => line !== undefined)
    : [t("account.live.unknown")];
  return (
    <Notice tone="warning" title={t("account.live.title")}>
      {lines.map((line) => (
        <AppText key={line} variant="sm">
          {line}
        </AppText>
      ))}
    </Notice>
  );
}
