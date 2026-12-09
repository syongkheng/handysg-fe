import { useState } from "react";
import { View } from "react-native";
import type { CustomerJob, Quote } from "@/api/jobs";
import { AppText, Button, Section } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { OptionCard } from "@/features/account/OptionCard";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { space } from "@/theme";
import { CONFIRM_ARM_MS } from "./confirmArm";
import { formatFee, tradeName } from "./jobFormat";
import { CUSTOMER_PAYMENT_NOTE, QuoteCard } from "./QuoteCard";

export type QuoteAnswer = "approve" | "decline";

/**
 * The quote on the customer's job, and their answer to it. If a new quote replaces the one on
 * screen, the choice is cleared and they're told, so nothing is approved that they haven't read.
 */
export function QuoteSection({ job, onAnswer }: { job: CustomerJob; onAnswer: (answer: QuoteAnswer, quoteId: string) => Promise<void> }) {
  const quote = job.quote ?? job.approvedQuote;
  const pendingId = quote?.status === "PENDING" ? quote.id : undefined;
  const [seen, setSeen] = useState(pendingId);
  const [replaced, setReplaced] = useState(false);
  const [error, setError] = useState<string>();
  // Adjusted while rendering, so the old choice never shows against the new figures.
  if (pendingId && pendingId !== seen) {
    setSeen(pendingId);
    if (seen) setReplaced(true);
  }
  if (!quote) return null;

  const canApprove = job.actions.includes("APPROVE_QUOTE");
  const canDecline = job.actions.includes("DECLINE_QUOTE");
  const earlier = quote.status === "PENDING" ? job.approvedQuote : null;

  async function answer(choice: QuoteAnswer, id: string) {
    setError(undefined);
    setReplaced(false);
    try {
      await onAnswer(choice, id);
    } catch (e) {
      setError(authErrorMessage(e));
    }
  }

  return (
    <Section title="Quote">
      {replaced ? (
        <Notice tone="info" title="The quote changed">
          Please check the new one before you answer.
        </Notice>
      ) : null}
      <QuoteCard quote={quote} paymentNote={CUSTOMER_PAYMENT_NOTE} previousCents={pendingId ? (earlier?.totalCents ?? job.previousQuoteTotalCents) : null} />
      {earlier ? <AppText variant="xs" tone="textMuted">{`Approved earlier: ${formatFee(earlier.totalCents)}. It still stands if you decline this one.`}</AppText> : null}
      {error ? <Notice title="Couldn’t send your answer">{error}</Notice> : null}
      {pendingId && (canApprove || canDecline) ? (
        <Decision key={quote.id} quote={quote} earlier={earlier} trade={tradeName(job.trade).toLowerCase()} canApprove={canApprove} canDecline={canDecline} onAnswer={(choice) => answer(choice, quote.id)} />
      ) : null}
    </Section>
  );
}

/** Approve or decline: nothing preselected, only the chosen button shows, and either is confirmed. */
function Decision({
  quote,
  earlier,
  trade,
  canApprove,
  canDecline,
  onAnswer,
}: {
  quote: Quote;
  earlier: Quote | null;
  trade: string;
  canApprove: boolean;
  canDecline: boolean;
  onAnswer: (answer: QuoteAnswer) => Promise<void>;
}) {
  const [choice, setChoice] = useState<QuoteAnswer>();
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const total = formatFee(quote.totalCents);

  async function send() {
    setConfirming(false);
    if (!choice || sending) return;
    setSending(true);
    try {
      await onAnswer(choice);
    } finally {
      setSending(false);
    }
  }

  return (
    <View style={{ gap: space[3] }}>
      <AppText weight={600}>Your answer</AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel="Your answer" style={{ gap: space[3] }}>
        <OptionCard
          title="Approve"
          hint={canApprove ? `Go ahead at ${total}` : "Not available right now"}
          selected={choice === "approve"}
          onPress={() => setChoice("approve")}
          disabled={!canApprove || sending}
        />
        <OptionCard
          title="Decline"
          hint={canDecline ? `The ${trade} can send a new quote` : "Not available right now"}
          selected={choice === "decline"}
          onPress={() => setChoice("decline")}
          disabled={!canDecline || sending}
        />
      </View>
      {choice === "approve" ? (
        <Button label="Approve quote" onPress={() => setConfirming(true)} loading={sending} />
      ) : choice === "decline" ? (
        <Button label="Decline quote" variant="warning" onPress={() => setConfirming(true)} loading={sending} />
      ) : null}
      <DangerDialog
        visible={confirming && choice === "approve"}
        tone="primary"
        armDelayMs={CONFIRM_ARM_MS}
        title={`Approve ${total}?`}
        message={`Call-out fee ${formatFee(quote.callOutFeeCents)}, labour ${formatFee(quote.labourCents)} and parts ${formatFee(quote.partsCents)}. Total ${total}. You pay the ${trade} directly after the job is done.`}
        confirmLabel="Yes, approve"
        cancelLabel="Not yet"
        onConfirm={() => void send()}
        onCancel={() => setConfirming(false)}
      />
      <DangerDialog
        visible={confirming && choice === "decline"}
        tone="warning"
        armDelayMs={CONFIRM_ARM_MS}
        title="Decline this quote?"
        message={`You’re declining the ${total} quote. The ${trade} can send you a new one.${earlier ? ` The approved quote of ${formatFee(earlier.totalCents)} still stands.` : ""}`}
        confirmLabel="Yes, decline"
        cancelLabel="Not yet"
        onConfirm={() => void send()}
        onCancel={() => setConfirming(false)}
      />
    </View>
  );
}
