import { View } from "react-native";
import { AppText } from "@/components";
import { space } from "@/theme";

/** One labelled fact about an application, read out as "label: value". */
export function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={{ gap: space[1] }}>
      <AppText variant="xs" tone="textMuted">
        {label}
      </AppText>
      <AppText>{value}</AppText>
    </View>
  );
}
