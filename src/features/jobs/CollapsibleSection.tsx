import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { AppText, Icon } from "@/components";
import { size, space, useTheme } from "@/theme";

/**
 * A titled group that opens and closes: the whole 44px+ header is the button, and says whether it
 * is expanded (`accessibilityState`). Collapsed content isn't rendered.
 */
export function CollapsibleSection({ title, expanded, onToggle, locked = false, children }: { title: string; expanded: boolean; onToggle: () => void; /** Held open (something inside is being edited): the header is disabled. */ locked?: boolean; children: ReactNode }) {
  const { color } = useTheme();
  return (
    <View style={{ gap: space[3] }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ expanded, disabled: locked }}
        disabled={locked}
        onPress={onToggle}
        style={({ pressed }) => ({
          minHeight: size.tapTarget,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: space[2],
          backgroundColor: pressed ? color.surfaceMuted : undefined,
        })}
      >
        <AppText variant="md" weight={600}>
          {title}
        </AppText>
        <Icon name={expanded ? "chevronUp" : "chevronDown"} size={size.iconSm} color={color.textMuted} />
      </Pressable>
      {expanded ? <View style={{ gap: space[6] }}>{children}</View> : null}
    </View>
  );
}
