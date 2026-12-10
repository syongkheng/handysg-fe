import { useState } from "react";
import { View } from "react-native";
import type { CustomerJob, Quote } from "@/api/jobs";
import { AppText, Button, Section } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { OptionCard } from "@/features/account/OptionCard";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { useT } from "@/i18n";
import { space } from "@/theme";
import { CONFIRM_ARM_MS } from "./confirmArm";
import { formatFee, tradeName } from "./jobFormat";
import { customerPaymentNote, QuoteCard } from "./QuoteCard";

export type QuoteAnswer = "approve" | "decline";

/**
 * The quote on the customer's job, and their answer to it. If a new quote replaces the one on
 * screen, the choice is cleared and they're told, so nothing is approved that they haven't read.
 */
export function QuoteSection({ job, onAnswer }: { job: CustomerJob; onAnswer: (answer: QuoteAnswer, quoteId: string) => Promise<void> }) {
  const { t } = useT();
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
    <Section title={t("panel.quote.title")}>
      {replaced ? (
        <Notice tone="info" title={t("panel.quote.changedTitle")}>
          {t("panel.quote.changedBody")}
        </Notice>
      ) : null}
      <QuoteCard quote={quote} paymentNote={customerPaymentNote()} previousCents={pendingId ? (earlier?.totalCents ?? job.previousQuoteTotalCents) : null} />
      {earlier ? <AppText variant="xs" tone="textMuted">{t("panel.quote.earlier", { total: formatFee(earlier.totalCents) })}</AppText> : null}
      {error ? <Notice title={t("panel.quote.cantSend")}>{error}</Notice> : null}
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
  const { t } = useT();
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
      <AppText weight={600}>{t("panel.quote.yourAnswer")}</AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel={t("panel.quote.yourAnswer")} style={{ gap: space[3] }}>
        <OptionCard
          title={t("panel.quote.approve")}
          hint={canApprove ? t("panel.quote.approveHint", { total }) : t("panel.quote.notNow")}
          selected={choice === "approve"}
          onPress={() => setChoice("approve")}
          disabled={!canApprove || sending}
        />
        <OptionCard
          title={t("panel.quote.decline")}
          hint={canDecline ? t("panel.quote.declineHint", { trade }) : t("panel.quote.notNow")}
          selected={choice === "decline"}
          onPress={() => setChoice("decline")}
          disabled={!canDecline || sending}
        />
      </View>
      {choice === "approve" ? (
        <Button label={t("panel.quote.approveBtn")} onPress={() => setConfirming(true)} loading={sending} />
      ) : choice === "decline" ? (
        <Button label={t("panel.quote.declineBtn")} variant="warning" onPress={() => setConfirming(true)} loading={sending} />
      ) : null}
      <DangerDialog
        visible={confirming && choice === "approve"}
        tone="primary"
        armDelayMs={CONFIRM_ARM_MS}
        title={t("panel.quote.approveTitle", { total })}
        message={t("panel.quote.approveMsg", { fee: formatFee(quote.callOutFeeCents), labour: formatFee(quote.labourCents), parts: formatFee(quote.partsCents), total, trade })}
        confirmLabel={t("panel.quote.yesApprove")}
        cancelLabel={t("panel.quote.notYet")}
        onConfirm={() => void send()}
        onCancel={() => setConfirming(false)}
      />
      <DangerDialog
        visible={confirming && choice === "decline"}
        tone="warning"
        armDelayMs={CONFIRM_ARM_MS}
        title={t("panel.quote.declineTitle")}
        message={earlier ? t("panel.quote.declineMsgEarlier", { total, trade, earlier: formatFee(earlier.totalCents) }) : t("panel.quote.declineMsg", { total, trade })}
        confirmLabel={t("panel.quote.yesDecline")}
        cancelLabel={t("panel.quote.notYet")}
        onConfirm={() => void send()}
        onCancel={() => setConfirming(false)}
      />
    </View>
  );
}
