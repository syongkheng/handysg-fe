import { useCallback } from "react";
import { Pressable, View } from "react-native";
import { preferencesApi } from "@/api/preferences";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppText, Icon } from "@/components";
import { useLiveData } from "@/features/jobs/useLiveData";
import { useOpenOnce } from "@/hooks/useOpenOnce";
import { radius, size, space, useTheme } from "@/theme";
import { preferencesSummary } from "./preferencesText";

/** The way to standby and preferred districts, saying how they stand. */
export function PreferencesRow() {
  const { color } = useTheme();
  const { getAccessToken } = useSessionActions();
  const open = useOpenOnce();
  const { state } = useLiveData(useCallback((signal: AbortSignal) => preferencesApi.get(getAccessToken(), signal), [getAccessToken]));
  const summary = state.status === "done" ? preferencesSummary(state.data) : state.status === "error" ? "Couldn’t load. Open to try again" : "Loading…";
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Standby and areas. ${summary}`}
      onPress={() => open("/work/preferences")}
      style={({ pressed }) => ({
        minHeight: size.tapTarget,
        flexDirection: "row",
        alignItems: "center",
        gap: space[3],
        paddingVertical: space[3],
        paddingHorizontal: space[4],
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: color.border,
        backgroundColor: pressed ? color.surfaceMuted : color.surface,
      })}
    >
      <View style={{ flex: 1, gap: space[1] }}>
        <AppText weight={600}>Standby and areas</AppText>
        <AppText variant="xs" tone="textMuted">
          {summary}
        </AppText>
      </View>
      <Icon name="chevronRight" size={size.iconSm} color={color.textMuted} />
    </Pressable>
  );
}
