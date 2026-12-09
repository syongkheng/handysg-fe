import type { ReactNode } from "react";
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import { radius, size, space, useTheme } from "@/theme";
import { usePressScale } from "./pressFeedback";

export interface PressableCardProps extends Omit<PressableProps, "style" | "children"> {
  children: ReactNode;
  /** `radius-lg` for cards and tiles (default); `radius-md` for a slim row such as the address chip. */
  rounded?: "md" | "lg";
  style?: StyleProp<ViewStyle>;
}

/**
 * A card you can press: the Card recipe (surface, 1px border, `space-4` padding) at least `size.row`
 * tall, going `color-surface-muted` and shrinking slightly while pressed. The one frame for job cards, trade tiles and
 * list rows, so they look and feel alike. Put the row's layout (direction, gap) in `style`.
 */
export function PressableCard({ rounded = "lg", style, children, ...rest }: PressableCardProps) {
  const { color } = useTheme();
  const pressScale = usePressScale();
  return (
    <Pressable
      {...rest}
      style={({ pressed }) => [
        {
          minHeight: size.row,
          padding: space[4],
          borderRadius: radius[rounded],
          borderWidth: 1,
          borderColor: color.border,
          backgroundColor: pressed ? color.surfaceMuted : color.surface,
        },
        style,
        rest.disabled ? undefined : pressScale(pressed),
      ]}
    >
      {children}
    </Pressable>
  );
}
