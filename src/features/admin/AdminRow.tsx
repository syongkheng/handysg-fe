import type { ReactNode } from "react";
import { View } from "react-native";
import { AppText, Icon, PressableCard } from "@/components";
import { size, space, useTheme } from "@/theme";

/** One thing in an admin list: a title over a muted line, its pills below, and a chevron. Opens it. */
export function AdminRow({ title, meta, label, onPress, children }: { title: string; meta: string; label: string; onPress: () => void; children: ReactNode }) {
  const { color } = useTheme();
  return (
    <PressableCard
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{ flexDirection: "row", alignItems: "center", gap: space[3] }}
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
      <Icon name="chevronRight" size={size.iconSm} color={color.textMuted} />
    </PressableCard>
  );
}
