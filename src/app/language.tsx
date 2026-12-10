import { Pressable, View } from "react-native";
import { AppBar, AppText, Screen } from "@/components";
import { Icon } from "@/components/Icon";
import { LANGUAGES } from "@/features/settings/languages";
import { SettingsGroup } from "@/features/settings/SettingsGroup";
import { localeInfo, setLanguage, useT, type LanguagePreference } from "@/i18n";
import { size, space, useTheme } from "@/theme";

/** Language picker, opened from Profile: each language in its own script, applied at once. Non-English ones are drafts and say so. */
export default function LanguageScreen() {
  const { color } = useTheme();
  const { t, locale, preference } = useT();
  // The tick follows the choice made: "Same as my phone" while following the phone, else the language picked.
  const options: { value: LanguagePreference; label: string }[] = [{ value: "system", label: t("settings.sameAsPhone") }, ...LANGUAGES.map((l) => ({ value: l.code, label: l.label }))];
  const draft = !localeInfo(locale).reviewed;
  return (
    <Screen header={<AppBar title={t("settings.language")} parent={t("nav.profile")} fallbackHref="/profile" />}>
      <View accessibilityRole="radiogroup" accessibilityLabel={t("settings.language")}>
        <SettingsGroup title={t("settings.appLanguage")}>
          {options.map((o) => {
            const selected = o.value === preference;
            return (
              <Pressable
                key={o.value}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                aria-checked={selected}
                accessibilityLabel={o.label}
                onPress={() => setLanguage(o.value)}
                style={{ minHeight: size.row, flexDirection: "row", alignItems: "center", paddingVertical: space[3], paddingHorizontal: space[4] }}
              >
                <AppText variant="md" weight={selected ? 600 : 400} style={{ flex: 1 }}>
                  {o.label}
                </AppText>
                {selected && <Icon name="check" size={size.iconMd} color={color.link} />}
              </Pressable>
            );
          })}
        </SettingsGroup>
      </View>
      {draft ? (
        <AppText variant="sm" tone="textMuted">
          {t("settings.draftNote")}
        </AppText>
      ) : null}
      <AppText variant="sm" tone="textMuted">
        {t("settings.legalEnglish")}
      </AppText>
    </Screen>
  );
}
