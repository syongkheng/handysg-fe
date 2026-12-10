import { useRef, useState } from "react";
import { adminApi, adminErrorMessage, isAccessRefused, SUSPEND_REASON_MAX, SUSPEND_REASON_MIN, type AdminApplicationDetail, type SuspensionResult } from "@/api/admin";
import { ApiError } from "@/api/ApiError";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppText, Button, Card, Section, TextField } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { Notice } from "@/features/auth/Notice";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { formatPostedAt } from "@/features/jobs/jobFormat.en";
import { visibleText } from "@/features/jobs/visibleText";

const jobs = (n: number) => `${n} ${n === 1 ? "job" : "jobs"}`;

function outcomeWords(r: SuspensionResult): string {
  if (!r.suspended) return "They can take jobs again, as far as their approvals allow.";
  const released = r.releasedJobs ? `${jobs(r.releasedJobs)} went back to open.` : "No jobs needed reopening.";
  return r.startedJobs ? `${released} ${jobs(r.startedJobs)} under way ${r.startedJobs === 1 ? "is" : "are"} still assigned: close from Jobs.` : released;
}

/**
 * Suspending an approved handyman, or reinstating them. Amber, as it can be undone. Suspending asks
 * for a reason they'll read; both confirm.
 */
export function Suspension({ application: a, reload, fail }: { application: AdminApplicationDetail; reload: () => void; fail: (e: unknown) => void }) {
  const { getAccessToken } = useSessionActions();
  const suspended = a.profileStatus === "SUSPENDED";
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SuspensionResult>();
  const [error, setError] = useState<string>();
  const inFlight = useRef(false);
  const short = visibleText(reason).length < SUSPEND_REASON_MIN;

  async function send() {
    setConfirming(false);
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(undefined);
    setResult(undefined);
    try {
      const token = getAccessToken();
      setResult(suspended ? await adminApi.reinstate(a.applicant.id, token) : await adminApi.suspend(a.applicant.id, reason.trim(), token));
      setOpen(false);
      setReason("");
      setTried(false);
      reload();
    } catch (e) {
      if (isAccessRefused(e)) fail(e);
      else setError(e instanceof ApiError && e.httpStatus === 404 ? "This person has no handyman profile." : adminErrorMessage(e));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <Section title="Suspension">
      {result ? (
        <Notice tone="success" title={result.suspended ? "Handyman suspended" : "Handyman reinstated"}>
          {outcomeWords(result)}
        </Notice>
      ) : null}
      {error ? <Notice title="Couldn’t change the suspension">{error}</Notice> : null}
      {suspended ? (
        <>
          <Card>
            <AppText weight={600}>This handyman is suspended</AppText>
            {a.suspendedAt ? <AppText variant="xs" tone="textMuted">{`Since ${formatPostedAt(a.suspendedAt)}`}</AppText> : null}
            {a.suspendReason ? <AppText tone="textMuted">{`Reason: “${a.suspendReason}”`}</AppText> : null}
          </Card>
          <Button label="Reinstate handyman" variant="secondary" onPress={() => setConfirming(true)} loading={busy} />
        </>
      ) : open ? (
        <Card>
          <TextField
            label="Reason for suspension"
            value={reason}
            onChangeText={(t) => setReason(t.slice(0, SUSPEND_REASON_MAX))}
            multiline
            maxLength={SUSPEND_REASON_MAX}
            editable={!busy}
            helper={`The handyman will read this. ${reason.length}/${SUSPEND_REASON_MAX}`}
            error={tried && short ? `Give a reason of at least ${SUSPEND_REASON_MIN} characters.` : undefined}
          />
          <Button
            label="Suspend"
            variant="warning"
            loading={busy}
            onPress={() => {
              setTried(true);
              if (!short) setConfirming(true);
            }}
          />
          <Button label="Don’t suspend" variant="secondary" onPress={() => setOpen(false)} disabled={busy} />
        </Card>
      ) : (
        <Button
          label="Suspend handyman"
          variant="warning"
          onPress={() => {
            setOpen(true);
            setResult(undefined);
          }}
        />
      )}
      <DangerDialog
        visible={confirming}
        tone={suspended ? "primary" : "warning"}
        armDelayMs={CONFIRM_ARM_MS}
        title={suspended ? "Reinstate this handyman?" : "Suspend this handyman?"}
        message={
          suspended
            ? `${a.applicant.username} will be able to take jobs again, as far as their approvals allow.`
            : `${a.applicant.username} can’t take or work on jobs, and sees your reason. Jobs not yet started go back to open. Started ones stay assigned for you to close.`
        }
        confirmLabel={suspended ? "Yes, reinstate" : "Yes, suspend"}
        cancelLabel="Not yet"
        onConfirm={() => void send()}
        onCancel={() => setConfirming(false)}
      />
    </Section>
  );
}
