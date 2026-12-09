import { Pressable, ScrollView, View } from "react-native";
import { radius, size, space, useTheme } from "@/theme";
import { AppText } from "./AppText";

/** More choices than this don't fit side by side on a phone: the control then scrolls sideways. */
const MAX_FIXED = 4;

/**
 * Design system "Filter chips": a compact segmented control for one choice at a time. One rounded
 * surface with a segment per option, each `tap-target` high; the chosen segment is filled with
 * primary-subtle and its label is 600 in `color-link`. Every segment has the same 1px frame, so
 * choosing never moves anything. Up to four segments share the width; more scroll sideways.
 */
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
  const scrolls = options.length > MAX_FIXED;
  const segments = options.map((o, i) => {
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
        style={({ pressed }) => ({
          flex: scrolls ? undefined : 1,
          minHeight: size.tapTarget,
          minWidth: size.tapTarget,
          paddingHorizontal: scrolls ? space[4] : space[2],
          alignItems: "center",
          justifyContent: "center",
          borderLeftWidth: i === 0 ? 0 : 1,
          borderLeftColor: color.border,
          backgroundColor: selected ? color.primarySubtle : pressed ? color.surfaceMuted : color.surface,
          opacity: disabled ? 0.6 : 1,
        })}
      >
        <AppText weight={selected ? 600 : 400} tone={selected ? "link" : "text"} numberOfLines={1}>
          {o.label}
        </AppText>
      </Pressable>
    );
  });

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={{ borderRadius: radius.md, borderWidth: 1, borderColor: color.borderStrong, backgroundColor: color.surface, overflow: "hidden" }}
    >
      {scrolls ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {segments}
        </ScrollView>
      ) : (
        <View style={{ flexDirection: "row" }}>{segments}</View>
      )}
    </View>
  );
}
