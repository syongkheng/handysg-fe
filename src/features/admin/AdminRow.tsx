import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { AppText, Icon } from "@/components";
import { radius, size, space, useTheme } from "@/theme";

/** One thing in an admin list: a title over a muted line, its pills below, and a chevron. Opens it. */
export function AdminRow({ title, meta, label, onPress, children }: { title: string; meta: string; label: string; onPress: () => void; children: ReactNode }) {
  const { color } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: space[3],
        padding: space[4],
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: color.border,
        backgroundColor: pressed ? color.surfaceMuted : color.surface,
      })}
    >
      <View style={{ flex: 1, gap: space[2] }}>
        <View style={{ gap: space[1] }}>
          <AppText weight={600}>{title}</AppText>
          <AppText variant="xs" tone="textMuted">
            {meta}
          </AppText>
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space[2] }}>{children}</View>
      </View>
      <Icon name="chevronRight" size={size.iconMd} color={color.textMuted} />
    </Pressable>
  );
}
