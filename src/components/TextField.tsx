import { useState, type ComponentRef, type Ref } from "react";
import { Pressable, TextInput, View, type TextInputProps } from "react-native";
import { useT } from "@/i18n";
import { fontFamily, radius, size, space, text, useTheme } from "@/theme";
import { AppText } from "./AppText";
import { Icon } from "./Icon";

export interface TextFieldProps extends Omit<TextInputProps, "style"> {
  /** Always visible above the input; also its accessible name. */
  label: string;
  /** Shown under the input in danger colour, and announced to screen readers. Replaces `helper`. */
  error?: string;
  helper?: string;
  /** Password fields: hides the text, with a Show / Hide button inside the field. */
  secureToggle?: boolean;
  /** Multi-line fields: starting height in input heights (default 3). */
  rows?: number;
  /** Multi-line fields: the height, in input heights, they stop growing at. */
  maxRows?: number;
  ref?: Ref<ComponentRef<typeof TextInput>>;
}

export function TextField({ label, error, helper, secureToggle = false, rows = 3, maxRows, ref, onFocus, onBlur, editable = true, ...rest }: TextFieldProps) {
  const { color } = useTheme();
  const { t } = useT();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const note = error ?? helper;

  return (
    <View style={{ gap: space[1] }}>
      <AppText variant="sm" weight={600}>
        {label}
      </AppText>
      <View style={{ justifyContent: "center" }}>
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={error}
          accessibilityState={{ disabled: !editable }}
          editable={editable}
          placeholderTextColor={color.textMuted}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...rest}
          secureTextEntry={secureToggle ? !revealed : rest.secureTextEntry}
          style={[
            {
              // Multi-line fields (a job description) start at `rows` input heights and grow with the text.
              minHeight: rest.multiline ? size.inputHeight * rows : size.inputHeight,
              maxHeight: maxRows ? size.inputHeight * maxRows : undefined,
              paddingVertical: rest.multiline ? space[3] : undefined,
              textAlignVertical: rest.multiline ? "top" : "center",
              borderRadius: radius.md,
              borderWidth: 1,
              borderColor: error ? color.danger : focused ? color.primary : color.borderStrong,
              backgroundColor: editable ? color.surface : color.surfaceMuted,
              paddingHorizontal: space[3],
              paddingRight: secureToggle ? size.tapTarget + space[6] : space[3],
              color: color.text,
              fontFamily: fontFamily(400),
              fontSize: text.base.fontSize,
            },
            focused && { outlineStyle: "solid", outlineWidth: 3, outlineColor: color.focusRing, outlineOffset: 0 },
          ]}
        />
        {secureToggle ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(revealed ? "common.hideField" : "common.showField", { field: label.toLowerCase() })}
            onPress={() => setRevealed((r) => !r)}
            style={{
              position: "absolute",
              right: 0,
              minWidth: size.tapTarget,
              minHeight: size.tapTarget,
              paddingHorizontal: space[3],
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <AppText variant="sm" weight={600} tone="link">
              {revealed ? t("common.hide") : t("common.show")}
            </AppText>
          </Pressable>
        ) : null}
      </View>
      {note ? (
        // An error also carries an alert icon, so it never rests on colour alone.
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: space[1] }}>
          {error ? (
            <View style={{ height: text.xs.lineHeight, justifyContent: "center" }}>
              <Icon name="alert" size={size.iconSm} color={color.danger} />
            </View>
          ) : null}
          <AppText variant="xs" tone={error ? "danger" : "textMuted"} accessibilityLiveRegion={error ? "polite" : "none"} style={{ flexShrink: 1 }}>
            {note}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}
