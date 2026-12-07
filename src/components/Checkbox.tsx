import { Pressable, View } from "react-native";
import { radius, size, space, useTheme } from "@/theme";
import { AppText } from "./AppText";
import { Icon } from "./Icon";

/** A tick box with its label and an optional muted line under it; the whole row is the 44px tap target. */
export function Checkbox({ label, hint, checked, onChange, disabled = false }: { label: string; hint?: string; checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean }) {
  const { color } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      aria-checked={checked}
      disabled={disabled}
      onPress={() => onChange(!checked)}
      style={{ minHeight: size.tapTarget, flexDirection: "row", alignItems: "center", gap: space[3], paddingVertical: hint ? space[1] : 0, opacity: disabled ? 0.6 : 1 }}
    >
      <View
        style={{
          width: size.iconLg,
          height: size.iconLg,
          borderRadius: radius.sm / 2,
          borderWidth: 2,
          borderColor: checked ? color.primary : color.borderStrong,
          backgroundColor: checked ? color.primary : color.surface,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {checked ? <Icon name="check" size={size.iconSm} color={color.onPrimary} /> : null}
      </View>
      <View style={{ flex: 1 }}>
        <AppText>{label}</AppText>
        {hint ? (
          <AppText variant="xs" tone="textMuted">
            {hint}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}
