import { View } from "react-native";
import { radius, size, space, useTheme } from "@/theme";
import { AppText } from "./AppText";
import { Button } from "./Button";
import { Icon, type IconName } from "./Icon";

/**
 * Design system "Empty state": the Step header's look for a list with nothing in it. A 44px icon
 * chip, a short title, one soft line, and at most one action. Calm and plain; no illustration.
 */
export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon: IconName;
  title: string;
  /** One soft line saying why it is empty or what to do. */
  children?: string;
  action?: { label: string; onPress: () => void; variant?: "primary" | "secondary" };
}) {
  const { color } = useTheme();
  return (
    <View style={{ gap: space[4], paddingVertical: space[2] }}>
      <View style={{ gap: space[3] }}>
        <View
          style={{
            width: size.tapTarget,
            height: size.tapTarget,
            borderRadius: radius.md,
            backgroundColor: color.primarySubtle,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name={icon} size={size.iconLg} color={color.link} />
        </View>
        <View style={{ gap: space[1] }}>
          <AppText variant="xl" weight={600} accessibilityRole="header">
            {title}
          </AppText>
          {children ? <AppText tone="textMuted">{children}</AppText> : null}
        </View>
      </View>
      {action ? <Button label={action.label} variant={action.variant ?? "primary"} onPress={action.onPress} /> : null}
    </View>
  );
}
