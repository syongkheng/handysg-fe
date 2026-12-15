import { View } from "react-native";
import { space } from "@/theme";
import { AppText } from "./AppText";

/** A tab's page title: text-2xl heading with an optional muted line under it. Screens put `space-6` between it and the groups below. */
export function PageTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={{ gap: space[1] }}>
      <AppText variant="2xl" accessibilityRole="header">
        {title}
      </AppText>
      {subtitle ? <AppText tone="textMuted">{subtitle}</AppText> : null}
    </View>
  );
}
