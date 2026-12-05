import type { ReactNode } from "react";
import { View } from "react-native";
import { AppText } from "@/components";
import { space } from "@/theme";
import { RowGroup } from "./RowGroup";

/** A titled group of settings rows: an overline heading, then the rows in one card (RowGroup). */
export function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: space[2] }}>
      <AppText overline tone="textMuted" accessibilityRole="header" style={{ paddingHorizontal: space[1] }}>
        {title}
      </AppText>
      <RowGroup>{children}</RowGroup>
    </View>
  );
}
