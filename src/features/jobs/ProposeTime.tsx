import { useState } from "react";
import { ApiError } from "@/api/ApiError";
import { jobsApi, type JobOptions, type NewTime } from "@/api/jobs";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppText, Button, Card, Section } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { Notice } from "@/features/auth/Notice";
import { useT } from "@/i18n";
import { CONFIRM_ARM_MS } from "./confirmArm";
import type { ProposalJob } from "./TimeProposal";
import { sameTime, timeErrorMessage, timeInSentence } from "./timeWording";
import { WhenPicker, type WhenValue } from "./WhenPicker";

const cap = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;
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
  const { t } = useT();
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
  const problem = !date ? t("panel.time.pickDay") : !slot ? t("panel.time.pickTime") : job.urgency === "SCHEDULED" && date === job.scheduledDate && slot === job.timeSlot ? sameTime() : undefined;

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

  const failure = error ? <Notice title={t("panel.time.cantPropose")}>{error}</Notice> : null;
  if (!open || !allowed) {
    return (
      <>
        {closed ? (
          <Notice tone="info" title={t("panel.time.changedTitle")}>
            {t("panel.time.formClosed")}
          </Notice>
        ) : null}
        {allowed ? <Button label={job.timeChange ? t("panel.time.differentBtn") : t("panel.time.proposeBtn")} variant="secondary" height="compact" onPress={start} /> : failure}
      </>
    );
  }

  return (
    <Section title={t("panel.time.proposeBtn")}>
      <AppText tone="textMuted">{t("panel.time.mustAccept", { other: cap(other) })}</AppText>
      {job.timeChange ? <AppText variant="xs" tone="textMuted">{t("panel.time.replaces")}</AppText> : null}
      {options ? (
        <WhenPicker scheduledOnly options={options} value={{ ...when, date }} tradeName="" error={tried ? problem : undefined} onChange={setWhen} />
      ) : error ? (
        <Button label={t("panel.time.loadAgain")} variant="secondary" height="compact" onPress={() => { setError(undefined); void load(); }} />
      ) : (
        <Card>
          <AppText tone="textMuted">{t("panel.time.loading")}</AppText>
        </Card>
      )}
      {failure}
      <Button
        label={t("panel.time.send")}
        disabled={!options}
        loading={sending}
        onPress={() => {
          setTried(true);
          setError(undefined);
          if (!problem) setConfirming(true);
        }}
      />
      <Button label={t("common.discard")} variant="secondary" height="compact" disabled={sending} onPress={() => onOpenChange(false)} />
      <DangerDialog
        visible={confirming && !problem}
        tone="primary"
        armDelayMs={CONFIRM_ARM_MS}
        title={date && slot ? t("panel.time.proposeTitle", { when: timeInSentence(date, slot) }) : ""}
        message={t("panel.time.askAccept", { other: cap(other) })}
        confirmLabel={t("panel.time.yesSend")}
        cancelLabel={t("panel.done.keepEditing")}
        onConfirm={() => void send()}
        onCancel={() => setConfirming(false)}
      />
    </Section>
  );
}
