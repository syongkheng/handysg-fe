import { useEffect, useState } from "react";
import { Modal, Pressable, View } from "react-native";
import { AppText, Button, Icon } from "@/components";
import { radius, size, space, useTheme } from "@/theme";

const TONES = {
  danger: { chip: "dangerSubtle", icon: "danger", glyph: "alert" },
  warning: { chip: "warningSubtle", icon: "warning", glyph: "alert" },
  primary: { chip: "primarySubtle", icon: "link", glyph: "checkCircle" },
} as const;

/**
 * A blocking confirmation. `tone` "danger" (default) for destructive actions that can't be undone
 * (red); "warning" for risky ones that can be recovered from (amber); "primary" (blue, with a tick)
 * for an ordinary but final step that deserves a second look (approving an application).
 * Scrim, a card with an icon, what will happen, and the confirm button over Cancel. Drawn by us
 * (not Alert.alert) so it looks the same on iOS, Android and web. Tapping the scrim cancels.
 * With `armDelayMs`, the confirm button ignores presses for that long after every opening, so the
 * second tap of a double tap can't confirm; Cancel works at once.
 */
export function DangerDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "danger",
  armDelayMs = 0,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  /** The safe choice's label; "Cancel" by default ("Keep job" when the action itself is a cancel). */
  cancelLabel?: string;
  tone?: keyof typeof TONES;
  armDelayMs?: number;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { color } = useTheme();
  const t = TONES[tone];
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!visible || !armDelayMs) return;
    const timer = setTimeout(() => setArmed(true), armDelayMs);
    return () => {
      clearTimeout(timer);
      setArmed(false);
    };
  }, [visible, armDelayMs]);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable
        accessibilityLabel={cancelLabel}
        onPress={onCancel}
        style={{ flex: 1, backgroundColor: color.scrim, justifyContent: "center", padding: space[5] }}
      >
        <Pressable
          accessibilityViewIsModal
          accessibilityRole="alert"
          onPress={() => {}}
          style={{ backgroundColor: color.surface, borderRadius: radius.lg, padding: space[5], gap: space[4] }}
        >
          <View
            style={{
              width: size.tapTarget,
              height: size.tapTarget,
              borderRadius: radius.full,
              backgroundColor: color[t.chip],
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon name={t.glyph} size={size.iconLg} color={color[t.icon]} />
          </View>
          <View style={{ gap: space[2] }}>
            <AppText variant="xl" weight={600} accessibilityRole="header">
              {title}
            </AppText>
            <AppText tone="textMuted">{message}</AppText>
          </View>
          <View style={{ gap: space[2] }}>
            <Button label={confirmLabel} variant={tone} held={armDelayMs > 0 && !armed} onPress={onConfirm} />
            <Button label={cancelLabel} variant="secondary" onPress={onCancel} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
