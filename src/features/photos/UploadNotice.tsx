import { Button } from "@/components";
import { Notice } from "@/features/auth/Notice";
import { useT } from "@/i18n";
import type { UploadState } from "./usePhotoUpload";

/** How adding photos is going; nothing while there's nothing to say. */
export function UploadNotice({ state, onRetry, onDismiss }: { state: UploadState; onRetry: () => void; onDismiss?: () => void }) {
  const { t, tn } = useT();
  if (state.status === "sending") {
    return (
      <Notice tone="info" title={t("photos.addingNofM", { current: state.current, total: state.total })}>
        {t("photos.keepOpen")}
      </Notice>
    );
  }
  if (state.status !== "failed") return null;
  return (
    <>
      <Notice tone="warning" title={tn("photos.wasntAdded", state.left.length)}>
        {state.message}
      </Notice>
      <Button label={t("photos.tryAdding")} variant="secondary" height="compact" onPress={onRetry} />
      {onDismiss ? <Button label={t("photos.leaveOut")} variant="secondary" height="compact" onPress={onDismiss} /> : null}
    </>
  );
}
