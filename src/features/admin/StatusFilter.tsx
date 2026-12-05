import { Pressable, View } from "react-native";
import type { LicenceStatus } from "@/api/handyman";
import { AppText } from "@/components";
import { radius, size, space, useTheme } from "@/theme";

export const STATUS_FILTERS: { value: LicenceStatus; label: string }[] = [
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "EXPIRED", label: "Expired" },
];

/** Design system "Filter chips": one status at a time; they wrap rather than shrink on a narrow phone. */
export function StatusFilter({ value, onChange }: { value: LicenceStatus; onChange: (status: LicenceStatus) => void }) {
  const { color } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Application status" style={{ flexDirection: "row", flexWrap: "wrap", gap: space[2] }}>
      {STATUS_FILTERS.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={o.label}
            onPress={() => onChange(o.value)}
            style={{
              flexGrow: 1,
              minHeight: size.tapTarget,
              minWidth: size.tapTarget,
              paddingHorizontal: space[2],
              alignItems: "center",
              justifyContent: "center",
              borderRadius: radius.md,
              borderWidth: selected ? 2 : 1,
              borderColor: selected ? color.primary : color.borderStrong,
              backgroundColor: selected ? color.primarySubtle : color.surface,
            }}
          >
            <AppText weight={selected ? 600 : 400}>{o.label}</AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
