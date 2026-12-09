import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { AppText } from "@/components";
import { usePressScale } from "@/components/pressFeedback";
import { radius, size, space, useTheme } from "@/theme";

/**
 * Design system "Option card": title text-base/600 over a hint text-xs muted; selected = 2px primary
 * border on primary-subtle. Used as a radio inside a radiogroup. `trailing` goes on the right, e.g. an
 * edit pencil (its own button, separate from selecting the card). `disabled` blocks choosing it and
 * greys it out (muted fill and text, dashed border); the hint should then say why, unless that's
 * obvious, as while the form is being sent. `fill` makes the card grow to its parent's height: set it
 * on cards side by side in a row, so they match in height when one hint wraps.
 */
export function OptionCard({
  title,
  hint,
  selected,
  onPress,
  trailing,
  disabled = false,
  fill = false,
}: {
  title: string;
  hint: string;
  selected: boolean;
  onPress: () => void;
  trailing?: ReactNode;
  disabled?: boolean;
  fill?: boolean;
}) {
  const { color } = useTheme();
  const pressScale = usePressScale();
  // A selected card stays recognisable when disabled: its thicker border and dot, in grey.
  const mark = disabled ? (selected ? color.textMuted : color.borderStrong) : selected ? color.primary : undefined;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      // react-native-web ignores accessibilityState: this is what tells a browser which one is chosen.
      aria-checked={selected}
      disabled={disabled}
      accessibilityLabel={`${title}. ${hint}`}
      onPress={onPress}
      style={({ pressed }) => ({
        ...(disabled ? undefined : pressScale(pressed)),
        minHeight: size.row,
        flexGrow: fill ? 1 : undefined,
        flexDirection: "row",
        gap: space[3],
        // A selected card's border is 1px thicker, so its padding is 1px less: the content never moves.
        padding: selected ? space[4] - 1 : space[4],
        borderRadius: radius.lg,
        borderWidth: selected ? 2 : 1,
        borderStyle: disabled ? "dashed" : "solid",
        borderColor: mark ?? color.border,
        backgroundColor: disabled ? color.surfaceMuted : selected ? color.primarySubtle : color.surface,
      })}
    >
      <View
        style={{
          width: size.iconMd,
          height: size.iconMd,
          marginTop: space[1] / 2,
          borderRadius: radius.full,
          borderWidth: 2,
          borderColor: mark ?? color.borderStrong,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {selected ? (
          <View style={{ width: space[2], height: space[2], borderRadius: radius.full, backgroundColor: mark }} />
        ) : null}
      </View>
      <View style={{ flex: 1, gap: space[1] }}>
        <AppText weight={600} tone={disabled ? "textMuted" : "text"}>
          {title}
        </AppText>
        <AppText variant="xs" tone="textMuted">
          {hint}
        </AppText>
      </View>
      {trailing}
    </Pressable>
  );
}
