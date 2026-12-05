import { Children, Fragment, type ReactNode } from "react";
import { View } from "react-native";
import { radius, space, useTheme } from "@/theme";

/** One card whose rows are separated by 1px color-border lines (iOS/Android grouped-list style). */
export function RowGroup({ children }: { children: ReactNode }) {
  const { color } = useTheme();
  const rows = Children.toArray(children);
  return (
    <View style={{ backgroundColor: color.surface, borderColor: color.border, borderWidth: 1, borderRadius: radius.lg, overflow: "hidden" }}>
      {rows.map((row, i) => (
        <Fragment key={i}>
          {i > 0 && <View testID="settings-divider" style={{ height: 1, backgroundColor: color.border, marginLeft: space[4] }} />}
          {row}
        </Fragment>
      ))}
    </View>
  );
}
