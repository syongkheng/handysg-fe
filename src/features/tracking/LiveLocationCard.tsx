import { View } from "react-native";
import type { CustomerJob } from "@/api/jobs";
import { AppText, Card } from "@/components";
import { Notice } from "@/features/auth/Notice";
import { ageText } from "./ageText";
import { LiveMap } from "./LiveMap";
import { mapAvailable } from "./mapStyle";
import { useTravelLocation } from "./useTravelLocation";
import { space } from "@/theme";

/** "Where is X": the handyman's position while they are on the way. Gone when the job isn't on the way. */
export function LiveLocationCard({ job, who }: { job: CustomerJob; who: string }) {
  const state = useTravelLocation(job.id);
  if (state.status === "loading") return null;
  if (state.status === "error") {
    return (
      <Notice tone="info" title={`Where is ${who}`}>
        We can’t check right now. We’ll keep trying while you’re on this page.
      </Notice>
    );
  }
  const where = state.data;
  const { state: kind } = where;
  if (kind === "NONE") return null;

  if (kind === "NOT_SHARING") {
    return (
      <Notice tone="info" title={`Where is ${who}`}>
        {`${who} isn’t sharing their location right now.`}
      </Notice>
    );
  }
  if (kind === "LOST") {
    return (
      <Notice tone="info" title={`Where is ${who}`}>
        {where.ageSeconds === undefined ? `Waiting for ${who}’s location…` : `We’ve lost ${who}’s location. They’re still on the way.`}
      </Notice>
    );
  }

  // LIVE and STALE carry a position.
  const stale = kind === "STALE";
  const when = where.ageSeconds === undefined ? undefined : ageText(where.ageSeconds);
  const line = when ? (stale ? `Last seen ${when}` : `Updated ${when}`) : stale ? "Last seen a little while ago" : "Updated just now";
  return (
    <Card accessible accessibilityLabel={`Where is ${who}. ${line}.`}>
      <AppText weight={600} accessibilityRole="header">{`Where is ${who}`}</AppText>
      {where.lat !== undefined && where.lng !== undefined && mapAvailable() ? (
        <LiveMap lat={where.lat} lng={where.lng} accuracyM={where.accuracyM} stale={stale} />
      ) : null}
      <View style={{ gap: space[1] }}>
        <AppText variant="sm" tone="textMuted">
          {line}
        </AppText>
        {stale ? (
          <AppText variant="xs" tone="textMuted">
            The map shows where they were last seen. They’re still on the way.
          </AppText>
        ) : null}
      </View>
    </Card>
  );
}
