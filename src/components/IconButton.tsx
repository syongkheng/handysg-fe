import { Pressable, View } from "react-native";
import { radius, size, space, useTheme } from "@/theme";
import { Icon, type IconName } from "./Icon";
import { usePressScale } from "./pressFeedback";

/** Round 44px icon-only button. `label` is required: it is the only thing a screen reader announces. */
export function IconButton({ icon, label, onPress, dot = false }: { icon: IconName; label: string; onPress: () => void; /** Something new: say so in the label too. */ dot?: boolean }) {
  const { color } = useTheme();
  const pressScale = usePressScale();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => ({
        ...pressScale(pressed),
        width: size.tapTarget,
        height: size.tapTarget,
        borderRadius: radius.full,
        borderWidth: 1,
        borderColor: color.border,
        backgroundColor: pressed ? color.surfaceMuted : color.surface,
        alignItems: "center",
        justifyContent: "center",
      })}
    >
      <Icon name={icon} size={size.iconMd} color={color.text} />
      {dot ? (
        <View
          testID="unread-dot"
          style={{
            position: "absolute",
            top: space[2],
            right: space[2],
            width: space[3],
            height: space[3],
            borderRadius: radius.full,
            borderWidth: 2,
            borderColor: color.surface,
            backgroundColor: color.danger,
          }}
        />
      ) : null}
    </Pressable>
  );
}
