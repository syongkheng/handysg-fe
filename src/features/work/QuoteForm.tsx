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
import { formatFee } from "@/features/jobs/jobFormat.en";
import { handymanPaymentNote } from "@/features/jobs/QuoteCard";
import { inEnglish } from "@/i18n";
import { space } from "@/theme";
import { amountText, parseAmount } from "./amount";

const AMOUNT_HELP = "Please use numbers, like 80 or 80.50.";

function quoteErrorMessage(e: unknown): string {
  // The server's field messages aren't written for people. It names labour when the total is too high.
  if (e instanceof ApiError && e.httpStatus === 400 && e.fieldName === "labourCents") return "That total is more than HandySG allows for one quote. Please check the amounts.";
  if (e instanceof ApiError && e.httpStatus === 400) return "HandySG couldn’t accept that quote. Please check the amounts and the note.";
  return authErrorMessage(e);
}

/**
 * Writing or revising a quote: labour and parts on top of the call-out fee, a live total, then a
 * confirmation that reads the figures back. What's typed stays while the job refreshes behind it.
 */
export function QuoteForm({ job, onSend, onClose }: { job: Pick<HandymanJob, "callOutFeeCents" | "quote" | "approvedQuote">; onSend: (input: QuoteInput) => Promise<void>; onClose: () => void }) {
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
    <Section title={earlier ? "Revise your quote" : "Your quote"}>
      <Card>
        <TextField
          label="Labour (S$)"
          value={labour}
          onChangeText={setLabour}
          keyboardType="decimal-pad"
          maxLength={10}
          placeholder="0.00"
          editable={!sending}
          error={labourCents === undefined && (tried || labour.length > 0) ? AMOUNT_HELP : undefined}
        />
        <TextField
          label="Parts (S$)"
          value={parts}
          onChangeText={setParts}
          keyboardType="decimal-pad"
          maxLength={10}
          placeholder="0.00"
          editable={!sending}
          error={partsCents === undefined && (tried || parts.length > 0) ? AMOUNT_HELP : undefined}
          helper="Leave a box empty if there’s nothing to charge."
        />
        <TextField
          label="Note (optional)"
          value={note}
          onChangeText={(t) => setNote(t.slice(0, HANDYMAN_NOTE_MAX))}
          multiline
          rows={2}
          maxLength={HANDYMAN_NOTE_MAX}
          editable={!sending}
          helper={`What the price covers. Please leave out phone numbers. ${note.length}/${HANDYMAN_NOTE_MAX}`}
        />
        <View style={{ gap: space[2] }}>
          <FactRow label="Call-out fee" value={formatFee(job.callOutFeeCents)} />
          <FactRow label="Total" value={total} total />
        </View>
      </Card>
      <Notice tone="info">{inEnglish(handymanPaymentNote)}</Notice>
      {error ? <Notice title="Couldn’t send your quote">{error}</Notice> : null}
      <Button
        label="Send quote"
        onPress={() => {
          setTried(true);
          if (valid) setConfirming(true);
        }}
        loading={sending}
      />
      <Button label="Discard" variant="secondary" onPress={onClose} disabled={sending} />
      <DangerDialog
        visible={confirming && valid}
        tone="primary"
        armDelayMs={CONFIRM_ARM_MS}
        title="Send this quote?"
        message={
          valid
            ? `Labour ${formatFee(labourCents)}, parts ${formatFee(partsCents)} and the ${formatFee(job.callOutFeeCents)} call-out fee. Total ${total}.${job.approvedQuote ? " The customer needs to approve it before it replaces the approved one." : job.quote ? " It replaces your earlier quote." : ""}`
            : ""
        }
        confirmLabel="Yes, send quote"
        cancelLabel="Keep editing"
        onConfirm={() => void send()}
        onCancel={() => setConfirming(false)}
      />
    </Section>
  );
}
