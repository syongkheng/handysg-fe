import { Pressable, View } from "react-native";
import { AppText, Icon } from "@/components";
import { useT } from "@/i18n";
import { radius, size, space, useTheme } from "@/theme";

/**
 * "With sam_the_plumber": the favourite this booking asks for, with an X that drops it (the job is then
 * booked as usual). One line under it says what asking does: the handyman is told, and nobody else is shut out.
 */
export function PreferredChip({ name, onRemove }: { name: string; onRemove: () => void }) {
  const { t } = useT();
  const { color } = useTheme();
  return (
    <View style={{ gap: space[2], alignItems: "flex-start" }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("favs.chipRemoveA11y", { name })}
        onPress={onRemove}
        style={({ pressed }) => ({
          minHeight: size.tapTarget,
          flexDirection: "row",
          alignItems: "center",
          gap: space[2],
          paddingLeft: space[4],
          paddingRight: space[3],
          borderRadius: radius.full,
          borderWidth: 1,
          borderColor: color.border,
          backgroundColor: pressed ? color.surfaceMuted : color.surface,
        })}
      >
        <AppText weight={600}>{t("favs.with", { name })}</AppText>
        <Icon name="close" size={size.iconSm} color={color.textMuted} />
      </Pressable>
      <AppText variant="xs" tone="textMuted">
        {t("favs.chipNote", { name })}
      </AppText>
    </View>
  );
}
