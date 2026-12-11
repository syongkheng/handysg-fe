import { useCallback } from "react";
import { View } from "react-native";
import { handymanApi, type HandymanSummary } from "@/api/handyman";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppText, Button, Card, SkeletonCard, StatusPill } from "@/components";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { tradeName } from "@/features/jobs/jobFormat";
import { useT } from "@/i18n";
import { ratingText } from "@/features/jobs/RatingLine";
import { useLiveData } from "@/features/jobs/useLiveData";
import { space } from "@/theme";
import { APPLICATION_STATUS } from "./applicationStatus";
import { expiryWords } from "./licenceExpiry";

/** One line per trade: the licence's status as a pill, and its expiry in the usual words. */
function LicenceLine({ licence }: { licence: HandymanSummary["licences"][number] }) {
  const status = APPLICATION_STATUS[licence.status];
  const expiry = expiryWords(licence);
  return (
    <View style={{ gap: space[1] }}>
      <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: space[2] }}>
        <AppText variant="sm" weight={600}>
          {tradeName(licence.trade)}
        </AppText>
        <StatusPill label={status.label} tone={status.tone} icon={status.icon} />
      </View>
      {expiry ? <AppText variant="xs" tone={expiry.urgent ? "warningText" : "textMuted"}>{`${expiry.label} ${expiry.value}`}</AppText> : null}
    </View>
  );
}

/**
 * Profile's stats for a handyman: jobs completed, their own rating and the status of each licence.
 * Their own numbers only. Render it only for someone with a handyman profile that isn't suspended
 * (the API refuses suspended ones).
 */
export function HandymanStatsCard() {
  const { getAccessToken } = useSessionActions();
  const { t } = useT();
  const load = useCallback((signal: AbortSignal) => handymanApi.summary(getAccessToken(), signal), [getAccessToken]);
  const { state, reload } = useLiveData(load, undefined, { signals: "any" });

  if (state.status === "loading") return <SkeletonCard />;
  if (state.status === "error") {
    // Suspended: the badge above already says so.
    if ((state.error as { httpStatus?: number } | undefined)?.httpStatus === 403) return null;
    return (
      <Card>
        <Notice title={t("handyman.stats.cantLoad")}>{authErrorMessage(state.error)}</Notice>
        <Button label={t("common.tryAgain")} variant="secondary" onPress={reload} />
      </Card>
    );
  }
  const { jobsCompleted, rating, licences } = state.data;
  return (
    <Card>
      <AppText variant="md" weight={600} accessibilityRole="header">
        {t("handyman.stats.title")}
      </AppText>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: space[3] }}>
        <AppText tone="textMuted">{t("handyman.stats.jobs")}</AppText>
        <AppText variant="lg" weight={700}>
          {jobsCompleted}
        </AppText>
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: space[3] }}>
        <AppText tone="textMuted">{t("handyman.stats.rating")}</AppText>
        <AppText weight={600}>{ratingText(rating)}</AppText>
      </View>
      {licences.length === 0 ? (
        <AppText variant="sm" tone="textMuted">
          {t("handyman.stats.none")}
        </AppText>
      ) : (
        licences.map((l) => <LicenceLine key={l.trade} licence={l} />)
      )}
    </Card>
  );
}
