import { useRef, useState } from "react";
import { ApiError } from "@/api/ApiError";
import { authApi } from "@/api/auth";
import { useSessionActions } from "@/auth/SessionProvider";
import { Button } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";

/**
 * "Delete address" on the edit form, behind a red confirmation. One already gone (404) counts as
 * deleted.
 */
export function DeleteAddress({ id, label, disabled, onDeleted }: { id: string; label: string; disabled?: boolean; onDeleted: () => void }) {
  const { getAccessToken } = useSessionActions();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const inFlight = useRef(false);

  async function remove() {
    setConfirming(false);
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(undefined);
    try {
      await authApi.deleteAddress(id, getAccessToken());
      onDeleted();
    } catch (e) {
      if (e instanceof ApiError && e.code === "entity_not_found") onDeleted();
      else setError(authErrorMessage(e));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      {error ? <Notice title="Couldn’t delete the address">{error}</Notice> : null}
      <Button label="Delete address" variant="secondary" onPress={() => setConfirming(true)} loading={busy} disabled={disabled} />
      <DangerDialog
        visible={confirming}
        armDelayMs={CONFIRM_ARM_MS}
        title={`Delete “${label}”?`}
        message="This can’t be undone. Jobs you’ve already posted keep the address. If this is your default, your oldest other address takes over."
        confirmLabel="Yes, delete"
        cancelLabel="Keep address"
        onConfirm={() => void remove()}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}
