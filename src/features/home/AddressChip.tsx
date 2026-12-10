import { useT } from "@/i18n";
import { Pressable, View } from "react-native";
import { AppText } from "@/components";
import { Icon } from "@/components/Icon";
import { radius, size, space, useTheme } from "@/theme";

/**
 * "Service address" row. Context, not a choice, so it is lighter than the trade cards: a borderless
 * `surface-muted` strip (radius-md, tap-target tall, no chevron) with "Change" as its action. Guests (and users with no saved address) see "Add your address".
 * The address itself is personal data (PDPA), so it is only ever shown to its signed-in owner.
 */
export function AddressChip({ address, onPress }: { address?: string; onPress: () => void }) {
  const { color } = useTheme();
  const { t } = useT();
  const action = address ? t("home.addressChange") : t("home.addressAdd");

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={address ? t("home.addressLabel", { address }) : t("home.addressAddLabel")}
      accessibilityHint={address ? t("home.addressChangeHint") : undefined}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: space[3],
        minHeight: size.tapTarget,
        paddingVertical: space[2],
        paddingHorizontal: space[3],
        borderRadius: radius.md,
        backgroundColor: pressed ? color.border : color.surfaceMuted,
      })}
    >
      <Icon name="pin" size={size.iconSm} color={color.textMuted} />
      <View style={{ flex: 1 }}>
        <AppText variant="xs" tone="textMuted">
          {t("book.serviceAddress")}
        </AppText>
        <AppText variant="sm" weight={500} numberOfLines={1}>
          {address ?? t("home.addressAddText")}
        </AppText>
      </View>
      <AppText variant="sm" weight={600} tone="link">
        {action}
      </AppText>
    </Pressable>
  );
}
