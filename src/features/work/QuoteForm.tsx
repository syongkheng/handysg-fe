import { useState } from "react";
import { View } from "react-native";
import { ApiError } from "@/api/ApiError";
import { HANDYMAN_NOTE_MAX, type HandymanJob, type QuoteInput } from "@/api/handymanJobs";
import { Button, Card, Section, TextField } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { FactRow } from "@/features/jobs/FactRow";
import { formatFee } from "@/features/jobs/jobFormat";
import { handymanPaymentNote } from "@/features/jobs/QuoteCard";
import { t as tg, useT } from "@/i18n";
import { space } from "@/theme";
import { amountText, parseAmount } from "./amount";

function quoteErrorMessage(e: unknown): string {
  // The server's field messages aren't written for people. It names labour when the total is too high.
  if (e instanceof ApiError && e.httpStatus === 400 && e.fieldName === "labourCents") return tg("workjob.quote.tooHigh");
  if (e instanceof ApiError && e.httpStatus === 400) return tg("workjob.quote.rejected");
  return authErrorMessage(e);
}

/**
 * Writing or revising a quote: labour and parts on top of the call-out fee, a live total, then a
 * confirmation that reads the figures back. What's typed stays while the job refreshes behind it.
 */
export function QuoteForm({ job, onSend, onClose }: { job: Pick<HandymanJob, "callOutFeeCents" | "quote" | "approvedQuote">; onSend: (input: QuoteInput) => Promise<void>; onClose: () => void }) {
  const { t } = useT();
  const AMOUNT_HELP = t("workjob.quote.amountHelp");
  const earlier = job.quote ?? job.approvedQuote;
  const [labour, setLabour] = useState(() => (earlier ? amountText(earlier.labourCents) : ""));
  const [parts, setParts] = useState(() => (earlier ? amountText(earlier.partsCents) : ""));
  const [note, setNote] = useState(() => earlier?.note ?? "");
  const [tried, setTried] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();

  const labourCents = parseAmount(labour);
  const partsCents = parseAmount(parts);
  const valid = labourCents !== undefined && partsCents !== undefined;
  const total = valid ? formatFee(job.callOutFeeCents + labourCents + partsCents) : "—";

  async function send() {
    setConfirming(false);
    if (!valid || sending) return;
    setSending(true);
    setError(undefined);
    try {
      await onSend({ labourCents, partsCents, ...(note.trim() ? { note: note.trim() } : {}) });
    } catch (e) {
      setError(quoteErrorMessage(e));
      setSending(false);
    }
  }

  return (
    <Section title={earlier ? t("workjob.quote.revise") : t("workjob.yourQuote")}>
      <Card>
        <TextField
          label={t("workjob.quote.labour")}
          value={labour}
          onChangeText={setLabour}
          keyboardType="decimal-pad"
          maxLength={10}
          placeholder="0.00"
          editable={!sending}
          error={labourCents === undefined && (tried || labour.length > 0) ? AMOUNT_HELP : undefined}
        />
        <TextField
          label={t("workjob.quote.parts")}
          value={parts}
          onChangeText={setParts}
          keyboardType="decimal-pad"
          maxLength={10}
          placeholder="0.00"
          editable={!sending}
          error={partsCents === undefined && (tried || parts.length > 0) ? AMOUNT_HELP : undefined}
          helper={t("workjob.quote.partsHelper")}
        />
        <TextField
          label={t("workjob.note")}
          value={note}
          onChangeText={(t) => setNote(t.slice(0, HANDYMAN_NOTE_MAX))}
          multiline
          rows={2}
          maxLength={HANDYMAN_NOTE_MAX}
          editable={!sending}
          helper={t("workjob.quote.noteHelper", { length: String(note.length), max: String(HANDYMAN_NOTE_MAX) })}
        />
        <View style={{ gap: space[2] }}>
          <FactRow label={t("workjob.quote.callOut")} value={formatFee(job.callOutFeeCents)} />
          <FactRow label={t("workjob.quote.total")} value={total} total />
        </View>
      </Card>
      <Notice tone="info">{handymanPaymentNote()}</Notice>
      {error ? <Notice title={t("workjob.quote.cantSend")}>{error}</Notice> : null}
      <Button
        label={t("workjob.sendQuote")}
        onPress={() => {
          setTried(true);
          if (valid) setConfirming(true);
        }}
        loading={sending}
      />
      <Button label={t("common.discard")} variant="secondary" onPress={onClose} disabled={sending} />
      <DangerDialog
        visible={confirming && valid}
        tone="primary"
        armDelayMs={CONFIRM_ARM_MS}
        title={t("workjob.quote.dlgTitle")}
        message={
          valid
            ? t(job.approvedQuote ? "workjob.quote.dlgMsgApproved" : job.quote ? "workjob.quote.dlgMsgEarlier" : "workjob.quote.dlgMsg", { labour: formatFee(labourCents), parts: formatFee(partsCents), fee: formatFee(job.callOutFeeCents), total })
            : ""
        }
        confirmLabel={t("workjob.quote.dlgYes")}
        cancelLabel={t("workjob.quote.keepEditing")}
        onConfirm={() => void send()}
        onCancel={() => setConfirming(false)}
      />
    </Section>
  );
}
