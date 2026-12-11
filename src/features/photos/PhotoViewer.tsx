import { useEffect, useState } from "react";
import { Modal, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppText, Button, IconButton } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { useT } from "@/i18n";
import { space, useTheme } from "@/theme";
import { RemotePhoto, type ShownPhoto } from "./RemotePhoto";

/**
 * One photo, whole, over the page (pinch to zoom on iOS), with the others a tap away. With `onRemove`,
 * a Remove button; `confirmRemove` asks first (a photo already on a job).
 */
export function PhotoViewer({
  photos,
  index,
  onIndex,
  onClose,
  onExpired,
  onRemove,
  confirmRemove = false,
}: {
  photos: readonly ShownPhoto[];
  /** The photo shown; undefined while closed. */
  index: number | undefined;
  onIndex: (index: number) => void;
  onClose: () => void;
  onExpired?: () => void;
  onRemove?: (photo: ShownPhoto) => void;
  confirmRemove?: boolean;
}) {
  const { color } = useTheme();
  const { t } = useT();
  const [confirming, setConfirming] = useState<string>();
  const shown = index === undefined ? undefined : Math.min(index, photos.length - 1);
  const photo = shown === undefined ? undefined : photos[shown];
  // The last one went away (removed elsewhere, or no longer mine to see).
  const gone = index !== undefined && photos.length === 0;
  useEffect(() => {
    if (gone) onClose();
  }, [gone, onClose]);
  if (shown === undefined || !photo) return null;
  const label = t("photos.viewerTitle", { i: shown + 1, n: photos.length });
  const remove = () => {
    setConfirming(undefined);
    onClose();
    onRemove?.(photo);
  };

  return (
    <Modal visible animationType="fade" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: color.bg }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space[3], paddingHorizontal: space[5], paddingVertical: space[2] }}>
          <AppText variant="xl" weight={600} accessibilityRole="header" style={{ flex: 1 }}>
            {label}
          </AppText>
          <IconButton icon="close" label={t("photos.closePhoto")} onPress={onClose} />
        </View>
        <ScrollView key={photo.id} maximumZoomScale={4} minimumZoomScale={1} contentContainerStyle={{ flex: 1 }} style={{ flex: 1 }}>
          <RemotePhoto photo={photo} label={label} onExpired={onExpired} retryable resizeMode="contain" style={{ flex: 1, width: "100%" }} />
        </ScrollView>
        <View style={{ gap: space[3], paddingHorizontal: space[5], paddingVertical: space[4] }}>
          {photos.length > 1 ? (
            <View style={{ flexDirection: "row", gap: space[3] }}>
              <View style={{ flex: 1 }}>
                <Button label={t("photos.previous")} accessibilityLabel={t("photos.previousPhoto")} variant="secondary" height="compact" disabled={shown === 0} onPress={() => onIndex(shown - 1)} />
              </View>
              <View style={{ flex: 1 }}>
                <Button label={t("photos.next")} accessibilityLabel={t("photos.nextPhoto")} variant="secondary" height="compact" disabled={shown === photos.length - 1} onPress={() => onIndex(shown + 1)} />
              </View>
            </View>
          ) : null}
          {onRemove ? <Button label={t("photos.removePhoto")} variant="warning" height="compact" onPress={() => (confirmRemove ? setConfirming(photo.id) : remove())} /> : null}
        </View>
      </SafeAreaView>
      <DangerDialog
        visible={confirming === photo.id}
        tone="warning"
        armDelayMs={CONFIRM_ARM_MS}
        title={t("photos.removeTitle")}
        message={t("photos.removeMsg")}
        confirmLabel={t("photos.yesRemove")}
        cancelLabel={t("photos.keep")}
        onConfirm={remove}
        onCancel={() => setConfirming(undefined)}
      />
    </Modal>
  );
}
