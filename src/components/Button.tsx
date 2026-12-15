import { useState } from "react";
import { ActivityIndicator, Pressable, View, type PressableProps } from "react-native";
import { radius, size, space, useTheme } from "@/theme";
import { AppText } from "./AppText";
import { hiddenFromReaders } from "./hiddenFromReaders";
import { PRESSED_FILL_OPACITY, usePressScale } from "./pressFeedback";

export interface ButtonProps extends Omit<PressableProps, "children" | "style"> {
  label: string;
  /**
   * One primary button per screen (design system rule). "warning" (amber) is for risky actions that
   * can be recovered from (cancelling a job); "danger" (red) only for destructive ones that can't be
   * undone (deleting an account).
   */
  variant?: "primary" | "secondary" | "warning" | "danger";
  /** Shows a spinner and blocks presses, e.g. while a request is in flight. */
  loading?: boolean;
  /**
   * Not pressable just yet: presses are ignored and it's announced as disabled, but it looks the
   * same, for a wait too short to be worth a flash (a confirm button arming).
   */
  held?: boolean;
  /** 52px by default; "compact" (48px) in 2-up rows; "tall" (56px) for a lone call to action in a card. */
  height?: "default" | "compact" | "tall";
}

export function Button({
  label,
  variant = "primary",
  loading = false,
  held = false,
  disabled,
  height = "default",
  onFocus,
  onBlur,
  ...rest
}: ButtonProps) {
  const { color } = useTheme();
  const [focused, setFocused] = useState(false);
  const pressScale = usePressScale();
  const inactive = !!disabled || loading;
  const unpressable = inactive || held;
  const primary = variant === "primary";
  const danger = variant === "danger";
  const warning = variant === "warning";
  // Danger and warning use text-inverse: white on light mode's dark red / amber, near-black on dark mode's
  // lighter red / amber (keeps 4.5:1 or more).
  const fg = primary ? color.onPrimary : danger || warning ? color.textInverse : color.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: unpressable, busy: loading }}
      disabled={unpressable}
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      {...rest}
      style={({ pressed }) => [
        {
          minHeight: size.buttonHeight + (height === "compact" ? -space[1] : height === "tall" ? space[1] : 0),
          borderRadius: radius.md,
          paddingHorizontal: space[5],
          alignItems: "center",
          justifyContent: "center",
          opacity: disabled && !loading ? 0.5 : 1,
        },
        primary
          ? { backgroundColor: pressed && !unpressable ? color.primaryHover : color.primary }
          : danger || warning
            ? { backgroundColor: danger ? color.danger : color.warning, opacity: pressed && !unpressable ? PRESSED_FILL_OPACITY : disabled && !loading ? 0.5 : 1 }
            : { backgroundColor: pressed && !unpressable ? color.surfaceMuted : color.surface, borderWidth: 1, borderColor: color.borderStrong },
        !unpressable && pressScale(pressed),
        focused && { outlineStyle: "solid", outlineWidth: 3, outlineColor: color.focusRing, outlineOffset: 0 },
      ]}
    >
      {/* The spinner sits just left of the label, out of the flow, so the label (and the button's width) never moves. */}
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        {loading && (
          <View testID="button-spinner" style={{ position: "absolute", right: "100%", marginRight: space[2] }}>
            <ActivityIndicator color={fg} {...hiddenFromReaders} />
          </View>
        )}
        <AppText variant="lg" style={{ color: fg }}>
          {label}
        </AppText>
      </View>
    </Pressable>
  );
}
