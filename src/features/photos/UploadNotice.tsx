import { Button } from "@/components";
import { Notice } from "@/features/auth/Notice";
import type { UploadState } from "./usePhotoUpload";

const photos = (n: number) => `${n} ${n === 1 ? "photo" : "photos"}`;

/** How adding photos is going; nothing while there's nothing to say. */
export function UploadNotice({ state, onRetry, onDismiss }: { state: UploadState; onRetry: () => void; onDismiss?: () => void }) {
  if (state.status === "sending") {
    return (
      <Notice tone="info" title={`Adding photo ${state.current} of ${state.total}`}>
        Please keep this page open.
      </Notice>
    );
  }
  if (state.status !== "failed") return null;
  return (
    <>
      <Notice tone="warning" title={`${photos(state.left.length)} ${state.left.length === 1 ? "wasn’t" : "weren’t"} added`}>
        {state.message}
      </Notice>
      <Button label="Try adding again" variant="secondary" height="compact" onPress={onRetry} />
      {onDismiss ? <Button label="Leave them out" variant="secondary" height="compact" onPress={onDismiss} /> : null}
    </>
  );
}
