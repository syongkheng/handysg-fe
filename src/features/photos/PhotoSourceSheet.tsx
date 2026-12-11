import { Modal, Pressable, View } from "react-native";
import { AppText, Button } from "@/components";
import { useT } from "@/i18n";
import { radius, space, useTheme } from "@/theme";
import type { CameraAccess } from "@/features/handyman/licenceFile";

/**
 * Where a job photo comes from: the camera or the library. Drawn by us (not an OS action sheet) so it
 * looks the same everywhere. After the camera was refused it says so plainly, and offers Settings when the
 * phone won't ask again. Tapping outside, or Cancel, closes it.
 */
export function PhotoSourceSheet({
  visible,
  refused,
  firstTime = false,
  onCamera,
  onLibrary,
  onSettings,
  onCancel,
}: {
  visible: boolean;
  /** Set after the camera was refused: why, and what can be done. */
  refused?: Exclude<CameraAccess, "granted">;
  /** The phone has never been asked for the camera, so it is about to. */
  firstTime?: boolean;
  onCamera: () => void;
  onLibrary: () => void;
  onSettings: () => void;
  onCancel: () => void;
}) {
  const { color } = useTheme();
  const { t } = useT();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable accessibilityLabel={t("photos.cancel")} onPress={onCancel} style={{ flex: 1, backgroundColor: color.scrim, justifyContent: "flex-end", padding: space[4] }}>
        <Pressable accessibilityViewIsModal onPress={() => {}} style={{ backgroundColor: color.surface, borderRadius: radius.lg, padding: space[5], gap: space[4] }}>
          <View style={{ gap: space[2] }}>
            <AppText variant="xl" weight={600} accessibilityRole="header">
              {t("photos.addTitle")}
            </AppText>
            {refused ? (
              <AppText accessibilityLiveRegion="polite">
                {refused === "blocked" ? t("photos.blocked") : t("photos.denied")}
              </AppText>
            ) : (
              <AppText tone="textMuted">{firstTime ? t("photos.firstTime") : t("photos.takeOrChoose")}</AppText>
            )}
          </View>
          <View style={{ gap: space[2] }}>
            {refused === "blocked" ? <Button label={t("photos.openSettings")} onPress={onSettings} /> : <Button label={t("photos.take")} onPress={onCamera} />}
            <Button label={t("photos.library")} variant="secondary" onPress={onLibrary} />
            <Button label={t("photos.cancel")} variant="secondary" onPress={onCancel} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
