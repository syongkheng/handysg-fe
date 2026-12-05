import { Pressable, View } from "react-native";
import { radius, size, space, useTheme } from "@/theme";
import { AppText } from "./AppText";
import { Icon } from "./Icon";

/** A tick box with its label; the whole row is the 44px tap target. */
export function Checkbox({ label, checked, onChange, disabled = false }: { label: string; checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean }) {
  const { color } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      aria-checked={checked}
      disabled={disabled}
      onPress={() => onChange(!checked)}
      style={{ minHeight: size.tapTarget, flexDirection: "row", alignItems: "center", gap: space[3], opacity: disabled ? 0.6 : 1 }}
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
      <AppText style={{ flex: 1 }}>{label}</AppText>
    </Pressable>
  );
}
