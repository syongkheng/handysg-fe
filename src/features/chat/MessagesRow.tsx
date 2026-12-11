import { View } from "react-native";
import { AppText, Icon, PressableCard, StatusPill } from "@/components";
import { useT } from "@/i18n";
import { size, space, useTheme } from "@/theme";

/** The way into a job's chat: one row, with how many messages are new. */
export function MessagesRow({ label, unread, onPress }: { label: string; unread: number; onPress: () => void }) {
  const { color } = useTheme();
  const { t } = useT();
  const fresh = unread > 0 ? t("chat.nNew", { n: unread }) : undefined;
  return (
    <PressableCard
      accessibilityRole="button"
      accessibilityLabel={fresh ? `${label}, ${fresh}` : label}
      onPress={onPress}
      style={{ flexDirection: "row", alignItems: "center", gap: space[3], paddingVertical: space[3] }}
    >
      <Icon name="message" size={size.iconMd} color={color.link} />
      <View style={{ flex: 1, flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: space[2] }}>
        <AppText variant="md" weight={600}>
          {label}
        </AppText>
        {fresh ? <StatusPill label={fresh} tone="warning" /> : null}
      </View>
      <Icon name="chevronRight" size={size.iconSm} color={color.textMuted} />
    </PressableCard>
  );
}
