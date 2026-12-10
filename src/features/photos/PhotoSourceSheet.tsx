import { Modal, Pressable, View } from "react-native";
import { AppText, Button } from "@/components";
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
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable accessibilityLabel="Cancel" onPress={onCancel} style={{ flex: 1, backgroundColor: color.scrim, justifyContent: "flex-end", padding: space[4] }}>
        <Pressable accessibilityViewIsModal onPress={() => {}} style={{ backgroundColor: color.surface, borderRadius: radius.lg, padding: space[5], gap: space[4] }}>
          <View style={{ gap: space[2] }}>
            <AppText variant="xl" weight={600} accessibilityRole="header">
              Add a photo
            </AppText>
            {refused ? (
              <AppText accessibilityLiveRegion="polite">
                {refused === "blocked"
                  ? "HandySG can’t use your camera, and your phone won’t ask again. You can allow it in Settings, or choose a photo from your library."
                  : "HandySG can’t use your camera without your OK. You can try again, or choose a photo from your library."}
              </AppText>
            ) : (
              <AppText tone="textMuted">{firstTime ? "Your phone will ask to use the camera. Only the photo you take is used." : "Take a new photo, or choose one you already have."}</AppText>
            )}
          </View>
          <View style={{ gap: space[2] }}>
            {refused === "blocked" ? <Button label="Open Settings" onPress={onSettings} /> : <Button label="Take a photo" onPress={onCamera} />}
            <Button label="Choose from library" variant="secondary" onPress={onLibrary} />
            <Button label="Cancel" variant="secondary" onPress={onCancel} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
