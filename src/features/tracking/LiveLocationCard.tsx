import { View } from "react-native";
import type { CustomerJob } from "@/api/jobs";
import { AppText, Card } from "@/components";
import { Notice } from "@/features/auth/Notice";
import { useT } from "@/i18n";
import { ageText } from "./ageText";
import { LiveMap } from "./LiveMap";
import { mapAvailable } from "./mapStyle";
import { useTravelLocation } from "./useTravelLocation";
import { space } from "@/theme";

/** "Where is X": the handyman's position while they are on the way. Gone when the job isn't on the way. */
export function LiveLocationCard({ job, who }: { job: CustomerJob; who: string }) {
  const state = useTravelLocation(job.id);
  const { t } = useT();
  const title = t("tracking.where", { who });
  if (state.status === "loading") return null;
  if (state.status === "error") {
    return (
      <Notice tone="info" title={title}>
        {t("tracking.cantCheck")}
      </Notice>
    );
  }
  const where = state.data;
  const { state: kind } = where;
  if (kind === "NONE") return null;

  if (kind === "NOT_SHARING") {
    return (
      <Notice tone="info" title={title}>
        {t("tracking.notSharing", { who })}
      </Notice>
    );
  }
  if (kind === "LOST") {
    return (
      <Notice tone="info" title={title}>
        {where.ageSeconds === undefined ? t("tracking.waiting", { who }) : t("tracking.lost", { who })}
      </Notice>
    );
  }

  // LIVE and STALE carry a position.
  const stale = kind === "STALE";
  const when = where.ageSeconds === undefined ? undefined : ageText(where.ageSeconds);
  const line = when ? (stale ? t("tracking.lastSeen", { when }) : t("tracking.updated", { when })) : stale ? t("tracking.lastSeenVague") : t("tracking.updatedNow");
  return (
    <Card accessible accessibilityLabel={t("tracking.cardLabel", { title, line })}>
      <AppText weight={600} accessibilityRole="header">{title}</AppText>
      {where.lat !== undefined && where.lng !== undefined && mapAvailable() ? (
        <LiveMap lat={where.lat} lng={where.lng} accuracyM={where.accuracyM} stale={stale} />
      ) : null}
      <View style={{ gap: space[1] }}>
        <AppText variant="sm" tone="textMuted">
          {line}
        </AppText>
        {stale ? (
          <AppText variant="xs" tone="textMuted">
            {t("tracking.mapStale")}
          </AppText>
        ) : null}
      </View>
    </Card>
  );
}
