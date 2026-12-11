import { useCallback } from "react";
import { View } from "react-native";
import { preferencesApi } from "@/api/preferences";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppText, Icon, PressableCard } from "@/components";
import { useLiveData } from "@/features/jobs/useLiveData";
import { useOpenOnce } from "@/hooks/useOpenOnce";
import { useT } from "@/i18n";
import { size, space, useTheme } from "@/theme";
import { preferencesSummary } from "./preferencesText";

/** The way to standby and preferred districts, saying how they stand. */
export function PreferencesRow() {
  const { color } = useTheme();
  const { t } = useT();
  const { getAccessToken } = useSessionActions();
  const open = useOpenOnce();
  const { state } = useLiveData(useCallback((signal: AbortSignal) => preferencesApi.get(getAccessToken(), signal), [getAccessToken]));
  const summary = state.status === "done" ? preferencesSummary(state.data) : state.status === "error" ? t("workjob.prefs.cantLoadRow") : t("common.loading");
  return (
    <PressableCard
      rounded="md"
      accessibilityRole="link"
      accessibilityLabel={t("workjob.prefs.rowLabel", { summary })}
      onPress={() => open("/work/preferences")}
      style={{ flexDirection: "row", alignItems: "center", gap: space[3], paddingVertical: space[3] }}
    >
      <View style={{ flex: 1, gap: space[1] }}>
        <AppText weight={600}>{t("workjob.prefs.title")}</AppText>
        <AppText variant="xs" tone="textMuted">
          {summary}
        </AppText>
      </View>
      <Icon name="chevronRight" size={size.iconSm} color={color.textMuted} />
    </PressableCard>
  );
}
