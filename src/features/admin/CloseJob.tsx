import { useRef, useState } from "react";
import { View } from "react-native";
import { adminErrorMessage, isAccessRefused } from "@/api/admin";
import { adminJobsApi, ADMIN_NOTE_MAX, ADMIN_NOTE_MIN, type AdminJobDetail, type CloseOutcome } from "@/api/adminJobs";
import { ApiError } from "@/api/ApiError";
import { useSessionActions } from "@/auth/SessionProvider";
import { Button, Card, Section, TextField } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { OptionCard } from "@/features/account/OptionCard";
import { Notice } from "@/features/auth/Notice";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { visibleText } from "@/features/jobs/visibleText";
import { space } from "@/theme";

/** Staff closing a stuck job: how it ends (nothing preselected), a reason both sides read, then a confirmation. */
export function CloseJob({ job, onClosed, reload, fail }: { job: AdminJobDetail; onClosed: (job: AdminJobDetail) => void; reload: () => void; fail: (e: unknown) => void }) {
  const { getAccessToken } = useSessionActions();
  const [outcome, setOutcome] = useState<CloseOutcome>();
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const inFlight = useRef(false);
  const short = visibleText(reason).length < ADMIN_NOTE_MIN;
  const done = outcome === "COMPLETED";

  async function send() {
    setConfirming(false);
    if (!outcome || short || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(undefined);
    try {
      onClosed(await adminJobsApi.close(job.id, outcome, reason.trim(), getAccessToken()));
    } catch (e) {
      if (isAccessRefused(e) || (e instanceof ApiError && e.httpStatus === 404)) fail(e);
      else {
        setError(adminErrorMessage(e));
        if (e instanceof ApiError && e.httpStatus === 409) reload();
      }
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <Section title="Close this job">
      <View accessibilityRole="radiogroup" accessibilityLabel="How the job ends" style={{ gap: space[3] }}>
        <OptionCard title="Close as completed" hint="The work was done" selected={done} onPress={() => setOutcome("COMPLETED")} disabled={busy} />
        <OptionCard title="Close as cancelled" hint="The job won’t be done" selected={outcome === "CANCELLED"} onPress={() => setOutcome("CANCELLED")} disabled={busy} />
      </View>
      {outcome ? (
        <Card>
          <TextField
            label="Reason"
            value={reason}
            onChangeText={(t) => setReason(t.slice(0, ADMIN_NOTE_MAX))}
            multiline
            maxLength={ADMIN_NOTE_MAX}
            editable={!busy}
            helper={`The customer and the handyman will both read this. ${reason.length}/${ADMIN_NOTE_MAX}`}
            error={tried && short ? `Give a reason of at least ${ADMIN_NOTE_MIN} characters.` : undefined}
          />
          <Button
            label={done ? "Close as completed" : "Close as cancelled"}
            variant={done ? "primary" : "warning"}
            loading={busy}
            onPress={() => {
              setTried(true);
              if (!short) setConfirming(true);
            }}
          />
        </Card>
      ) : null}
      {error ? <Notice title="Couldn’t close the job">{error}</Notice> : null}
      <DangerDialog
        visible={confirming}
        tone={done ? "primary" : "warning"}
        armDelayMs={CONFIRM_ARM_MS}
        title={done ? "Close this job as completed?" : "Close this job as cancelled?"}
        message="The customer and the handyman are told, with your reason. This can’t be undone in the app."
        confirmLabel="Yes, close it"
        cancelLabel="Not yet"
        onConfirm={() => void send()}
        onCancel={() => setConfirming(false)}
      />
    </Section>
  );
}
