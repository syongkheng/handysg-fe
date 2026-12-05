import { View } from "react-native";
import { AppText } from "@/components";
import { space } from "@/theme";

/** A label on the left and its value on the right; both wrap with large text. */
export function FactRow({ label, value, total = false }: { label: string; value: string; total?: boolean }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline", columnGap: space[3], rowGap: space[1] }}>
      <AppText variant={total ? "lg" : "base"} weight={total ? 700 : 400} tone={total ? "text" : "textMuted"}>
        {label}
      </AppText>
      <AppText variant={total ? "lg" : "base"} weight={total ? 700 : 600} style={{ flexShrink: 1, textAlign: "right", marginLeft: "auto" }}>
        {value}
      </AppText>
    </View>
  );
}
