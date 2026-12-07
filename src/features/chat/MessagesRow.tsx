import { Pressable, View } from "react-native";
import { AppText, Icon, StatusPill } from "@/components";
import { radius, size, space, useTheme } from "@/theme";

/** The way into a job's chat: one row, with how many messages are new. */
export function MessagesRow({ label, unread, onPress }: { label: string; unread: number; onPress: () => void }) {
  const { color } = useTheme();
  const fresh = unread > 0 ? `${unread} new` : undefined;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={fresh ? `${label}, ${fresh}` : label}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: size.buttonHeight,
        flexDirection: "row",
        alignItems: "center",
        gap: space[3],
        paddingHorizontal: space[4],
        paddingVertical: space[3],
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: color.border,
        backgroundColor: pressed ? color.surfaceMuted : color.surface,
      })}
    >
      <Icon name="message" size={size.iconMd} color={color.link} />
      <View style={{ flex: 1, flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: space[2] }}>
        <AppText variant="md" weight={600}>
          {label}
        </AppText>
        {fresh ? <StatusPill label={fresh} tone="warning" /> : null}
      </View>
      <Icon name="chevronRight" size={size.iconMd} color={color.textMuted} />
    </Pressable>
  );
}
