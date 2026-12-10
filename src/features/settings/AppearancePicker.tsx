import { Pressable, View } from "react-native";
import { AppText } from "@/components";
import { useT } from "@/i18n";
import { radius, size, space, useTheme, type ThemePreference } from "@/theme";

const OPTIONS = [
  { value: "system", key: "settings.themeSystem" },
  { value: "light", key: "settings.themeLight" },
  { value: "dark", key: "settings.themeDark" },
] as const satisfies readonly { value: ThemePreference; key: string }[];

/** Follow the phone's setting, or force light/dark. Uses the option-card pattern (selected = 2px primary border). */
export function AppearancePicker() {
  const { color, preference, setPreference } = useTheme();
  const { t } = useT();

  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={t("settings.appearance")} style={{ flexDirection: "row", gap: space[2] }}>
      {OPTIONS.map((o) => {
        const selected = o.value === preference;
        const label = t(o.key);
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            aria-checked={selected}
            accessibilityLabel={label}
            onPress={() => setPreference(o.value)}
            style={{
              flex: 1,
              minHeight: size.tapTarget,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: radius.md,
              borderWidth: selected ? 2 : 1,
              borderColor: selected ? color.primary : color.borderStrong,
              backgroundColor: selected ? color.primarySubtle : color.surface,
            }}
          >
            <AppText weight={selected ? 600 : 400}>{label}</AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
