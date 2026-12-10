import { useT } from "@/i18n";
import { View } from "react-native";
import { AppText, TextLink } from "@/components";
import { space } from "@/theme";

/** A quiet line when the latest refresh failed and older data is still on screen. */
export function StaleNote({ onRetry }: { onRetry: () => void }) {
  const { t } = useT();
  return (
    <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: space[3] }}>
      <AppText variant="xs" tone="textMuted">
        {t("jobs.staleNote")}
      </AppText>
      <TextLink label={t("common.tryAgain")} variant="xs" onPress={onRetry} />
    </View>
  );
}
