import { useState } from "react";
import { Linking, View } from "react-native";
import { Button } from "@/components";
import { Notice } from "@/features/auth/Notice";
import { useT } from "@/i18n";
import { space } from "@/theme";
import type { TravelSharing } from "./useTravelSharing";

/** Tells a handyman on the way whether the customer can see where they are, and how to fix it if not. */
export function TravelSharingNotice({ sharing, onRetry }: { sharing: TravelSharing; onRetry: () => Promise<void> }) {
  const [asking, setAsking] = useState(false);
  const { t } = useT();
  if (sharing.status === "none") return null;

  const settings = <Button label={t("tracking.openSettings")} variant="secondary" height="compact" onPress={() => void Linking.openSettings()} />;
  if (sharing.status === "sharing") {
    return sharing.mode === "background" ? (
      <Notice tone="info" title={t("tracking.sharingTitle")}>
        {t("tracking.sharingBody")}
      </Notice>
    ) : (
      <View style={{ gap: space[2] }}>
        <Notice tone="info" title={t("tracking.whileOpenTitle")}>
          {t("tracking.whileOpenBody")}
        </Notice>
        {settings}
      </View>
    );
  }

  const text =
    sharing.reason === "services_off"
      ? t("tracking.servicesOff")
      : sharing.reason === "denied"
        ? t("tracking.denied")
        : t("tracking.failed");
  return (
    <View style={{ gap: space[2] }}>
      <Notice tone="info" title={t("tracking.cantSeeTitle")}>
        {text}
      </Notice>
      {sharing.reason === "services_off" || (sharing.reason === "denied" && !sharing.canAskAgain) ? (
        settings
      ) : (
        <Button
          label={t("tracking.share")}
          variant="secondary"
          height="compact"
          loading={asking}
          onPress={() => {
            setAsking(true);
            void onRetry().finally(() => setAsking(false));
          }}
        />
      )}
    </View>
  );
}
