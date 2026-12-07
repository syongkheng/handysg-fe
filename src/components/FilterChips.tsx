import { Pressable, View } from "react-native";
import { radius, size, space, useTheme } from "@/theme";
import { AppText } from "./AppText";

/** Design system "Filter chips": one choice at a time; they wrap rather than shrink on a narrow phone. */
export function FilterChips<T extends string | number>({
  label,
  options,
  value,
  onChange,
  disabled = false,
}: {
  /** The group's accessible name. */
  label: string;
  options: readonly { value: T; label: string }[];
  /** Undefined: nothing chosen. */
  value: T | undefined;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  const { color } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: "row", flexWrap: "wrap", gap: space[2] }}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected, disabled }}
            aria-checked={selected}
            accessibilityLabel={o.label}
            disabled={disabled}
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
              opacity: disabled ? 0.6 : 1,
            }}
          >
            <AppText weight={selected ? 600 : 400}>{o.label}</AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
