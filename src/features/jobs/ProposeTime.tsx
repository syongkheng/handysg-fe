import { useState } from "react";
import { ApiError } from "@/api/ApiError";
import { jobsApi, type JobOptions, type NewTime } from "@/api/jobs";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppText, Button, Card, Section } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { Notice } from "@/features/auth/Notice";
import { CONFIRM_ARM_MS } from "./confirmArm";
import type { ProposalJob } from "./TimeProposal";
import { SAME_TIME, timeErrorMessage, timeInSentence } from "./timeWording";
import { WhenPicker, type WhenValue } from "./WhenPicker";

const EMPTY: WhenValue = { urgency: "SCHEDULED" };

/**
 * "Propose a new time": a quiet button that opens the day and time chips, then reads the choice back
 * before sending. Only offered while the server allows it; if that stops, the form closes and says so.
 */
export function ProposeTime({
  job,
  other,
  open,
  onOpenChange,
  onPropose,
}: {
  job: ProposalJob;
  /** "your plumber" or "the customer". */
  other: string;
  /** Held by the page, which may put its own main action away meanwhile. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPropose: (when: NewTime) => Promise<void>;
}) {
  const { getAccessToken } = useSessionActions();
  const [options, setOptions] = useState<JobOptions>();
  const [when, setWhen] = useState<WhenValue>(EMPTY);
  const [tried, setTried] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();
  const [closed, setClosed] = useState(false);
  const allowed = job.actions.includes("PROPOSE_TIME");

  // The page closes the form once the job stops allowing it: say so here. Adjusted while rendering.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open && !allowed) setClosed(true);
    if (!open) setConfirming(false);
  }

  async function load() {
    setOptions(undefined);
    try {
      setOptions(await jobsApi.options(getAccessToken()));
    } catch (e) {
      setError(timeErrorMessage(e));
    }
  }

  function start() {
    setWhen(EMPTY);
    setTried(false);
    setError(undefined);
    setClosed(false);
    onOpenChange(true);
    void load();
  }

  const date = when.date ?? options?.dates[0]?.date;
  const slot = options?.dates.find((d) => d.date === date)?.timeSlots.find((s) => s === when.timeSlot);
  const problem = !date ? "Pick a day." : !slot ? "Pick a time." : job.urgency === "SCHEDULED" && date === job.scheduledDate && slot === job.timeSlot ? SAME_TIME : undefined;

  async function send() {
    setConfirming(false);
    if (problem || !date || !slot || sending) return;
    setSending(true);
    setError(undefined);
    try {
      await onPropose({ scheduledDate: date, timeSlot: slot });
      onOpenChange(false);
    } catch (e) {
      setError(timeErrorMessage(e));
      // The window closed while choosing: show the times as they are now.
      if (e instanceof ApiError && e.httpStatus === 400) {
        setWhen({ ...when, timeSlot: undefined });
        void load();
      }
    } finally {
      setSending(false);
    }
  }

  const failure = error ? <Notice title="Couldn’t propose a new time">{error}</Notice> : null;
  if (!open || !allowed) {
    return (
      <>
        {closed ? (
          <Notice tone="info" title="The job changed">
            The new time form was closed, as the time can’t be changed now.
          </Notice>
        ) : null}
        {allowed ? <Button label={job.timeChange ? "Propose a different time" : "Propose a new time"} variant="secondary" height="compact" onPress={start} /> : failure}
      </>
    );
  }

  return (
    <Section title="Propose a new time">
      <AppText tone="textMuted">{`${other.charAt(0).toUpperCase()}${other.slice(1)} has to accept it. Until then, the booked time stands.`}</AppText>
      {job.timeChange ? <AppText variant="xs" tone="textMuted">Sending this replaces the proposal waiting now.</AppText> : null}
      {options ? (
        <WhenPicker scheduledOnly options={options} value={{ ...when, date }} tradeName="" error={tried ? problem : undefined} onChange={setWhen} />
      ) : error ? (
        <Button label="Load the times again" variant="secondary" height="compact" onPress={() => { setError(undefined); void load(); }} />
      ) : (
        <Card>
          <AppText tone="textMuted">Loading the times…</AppText>
        </Card>
      )}
      {failure}
      <Button
        label="Send proposal"
        disabled={!options}
        loading={sending}
        onPress={() => {
          setTried(true);
          setError(undefined);
          if (!problem) setConfirming(true);
        }}
      />
      <Button label="Discard" variant="secondary" height="compact" disabled={sending} onPress={() => onOpenChange(false)} />
      <DangerDialog
        visible={confirming && !problem}
        tone="primary"
        armDelayMs={CONFIRM_ARM_MS}
        title={date && slot ? `Propose ${timeInSentence(date, slot)}?` : ""}
        message={`${other.charAt(0).toUpperCase()}${other.slice(1)} is asked to accept it.`}
        confirmLabel="Yes, send it"
        cancelLabel="Keep editing"
        onConfirm={() => void send()}
        onCancel={() => setConfirming(false)}
      />
    </Section>
  );
}
