import { Pressable } from "react-native";
import { size, useTheme } from "@/theme";
import { Icon } from "./Icon";
import { PRESSED_QUIET_OPACITY, usePressScale } from "./pressFeedback";

/** Half of what a 44px box has around a 16px icon: taken back as margin, so the layout sees only the pencil. */
const AROUND = (size.tapTarget - size.iconSm) / 2;

/**
 * Design system "Edit pencil": a 16px pencil in color-link inside a real 44px button (not hitSlop,
 * which the web ignores). `dropped` moves it down to sit with a card's first line.
 */
export function EditPencil({ label, onPress, dropped = 0 }: { label: string; onPress: () => void; dropped?: number }) {
  const { color } = useTheme();
  const pressScale = usePressScale();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        width: size.tapTarget,
        height: size.tapTarget,
        alignItems: "center",
        justifyContent: "center",
        margin: -AROUND,
        marginTop: dropped - AROUND,
        opacity: pressed ? PRESSED_QUIET_OPACITY : 1,
        ...pressScale(pressed),
      })}
    >
      <Icon name="edit" size={size.iconSm} color={color.link} />
    </Pressable>
  );
}
