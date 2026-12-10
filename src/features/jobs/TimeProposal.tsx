import { useState } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import type { TimeChange, TimeChangeAnswer, TimeSlot, JobUrgency, VisitStatus } from "@/api/jobs";
import { AppText, Button, Card, Section, StatusPill } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { OptionCard } from "@/features/account/OptionCard";
import { Notice } from "@/features/auth/Notice";
import { useT } from "@/i18n";
import { space } from "@/theme";
import { CONFIRM_ARM_MS } from "./confirmArm";
import { FactRow } from "./FactRow";
import { whenLabel, type JobSide } from "./jobFormat";
import { timeErrorMessage, timeInSentence, timeLabel } from "./timeWording";

const cap = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;

export interface ProposalJob {
  urgency: JobUrgency;
  scheduledDate: string | null;
  timeSlot: TimeSlot | null;
  visitStatus: VisitStatus;
  timeChange: TimeChange | null;
  actions: readonly string[];
}

/**
 * The proposed new time waiting on someone. Theirs: pick accept or decline (nothing preselected),
 * submit, confirm. Mine: a quiet "waiting", with a way to withdraw it. Nothing without a proposal,
 * but a failure to answer one is still said after it has gone.
 */
export function TimeProposal({
  job,
  side,
  other,
  onAnswer,
  onLayout,
}: {
  /** Told where the proposal sits, for a button elsewhere that scrolls to it. */
  onLayout?: (e: LayoutChangeEvent) => void;
  job: ProposalJob;
  side: JobSide;
  /** "your plumber" or "the customer". */
  other: string;
  onAnswer: (answer: TimeChangeAnswer, proposalId: string) => Promise<void>;
}) {
  const { t } = useT();
  const [error, setError] = useState<string>();
  const proposal = job.timeChange;
  const failure = error ? <Notice title={t("panel.time.cantUpdate")}>{error}</Notice> : null;
  if (!proposal) return failure ? <View onLayout={onLayout}>{failure}</View> : null;
  const mine = proposal.proposedBy === side;

  async function answer(choice: TimeChangeAnswer, id: string) {
    setError(undefined);
    try {
      await onAnswer(choice, id);
    } catch (e) {
      setError(timeErrorMessage(e));
    }
  }

  return (
    <View onLayout={onLayout}>
      <Section title={mine ? t("panel.time.yourProposed") : t("panel.time.newProposed")}>
      <Card>
        {mine ? <StatusPill label={t("panel.time.waitingReply")} tone="info" icon="activity" /> : <StatusPill label={t("panel.time.needsAnswer")} tone="warning" icon="alert" />}
        <FactRow label={t("panel.time.bookedNow")} value={whenLabel(job)} />
        <FactRow label={t("panel.time.proposed")} value={timeLabel(proposal.scheduledDate, proposal.timeSlot)} />
        <AppText variant="xs" tone="textMuted">
          {mine ? t("panel.time.standsUntil", { other }) : t("panel.time.suggests", { other: cap(other) })}
        </AppText>
      </Card>
      {failure}
      {/* A new proposal is a new question: nothing chosen carries over. */}
      <Answer key={proposal.id} job={job} proposal={proposal} mine={mine} other={other} onAnswer={(choice) => answer(choice, proposal.id)} />
    </Section>
    </View>
  );
}

function Answer({ job, proposal, mine, other, onAnswer }: { job: ProposalJob; proposal: TimeChange; mine: boolean; other: string; onAnswer: (answer: TimeChangeAnswer) => Promise<void> }) {
  const { t } = useT();
  const [choice, setChoice] = useState<TimeChangeAnswer>();
  const [confirming, setConfirming] = useState<TimeChangeAnswer>();
  const [sending, setSending] = useState(false);
  const canAccept = job.actions.includes("ACCEPT_TIME");
  const canDecline = job.actions.includes("DECLINE_TIME");
  const proposed = timeInSentence(proposal.scheduledDate, proposal.timeSlot);
  const booked = job.urgency === "URGENT" ? t("panel.time.urgentBooked") : whenLabel(job).replace(/^(Today|Tomorrow)/, (w) => w.toLowerCase());

  async function send() {
    const what = confirming;
    setConfirming(undefined);
    if (!what || sending) return;
    setSending(true);
    try {
      await onAnswer(what);
    } finally {
      setSending(false);
    }
  }

  const copy =
    confirming === "accept"
      ? {
          tone: "primary" as const,
          title: t("panel.time.moveTitle", { when: proposed }),
          message: `${job.urgency === "URGENT" ? t("panel.time.moveUrgent") : t("panel.time.moveReplaces", { booked })}${job.visitStatus === "NONE" ? "" : ` ${t("panel.time.travelCleared")}`}`,
          confirm: t("panel.time.yesMove"),
          cancel: t("panel.quote.notYet"),
        }
      : confirming === "decline"
        ? { tone: "warning" as const, title: t("panel.time.keepTitle"), message: t("panel.time.keepMsg", { other: cap(other), booked }), confirm: t("panel.time.yesDecline"), cancel: t("panel.quote.notYet") }
        : { tone: "warning" as const, title: t("panel.time.withdrawTitle"), message: t("panel.time.withdrawMsg", { booked }), confirm: t("panel.time.yesWithdraw"), cancel: t("panel.time.keepIt") };

  return (
    <View style={{ gap: space[3] }}>
      {mine ? (
        job.actions.includes("WITHDRAW_TIME") ? (
          <Button label={t("panel.time.withdrawBtn")} variant="secondary" height="compact" onPress={() => setConfirming("withdraw")} loading={sending} />
        ) : null
      ) : canAccept || canDecline ? (
        <>
          <View accessibilityRole="radiogroup" accessibilityLabel={t("panel.time.yourAnswer")} style={{ gap: space[3] }}>
            <OptionCard title={t("panel.time.acceptOpt")} hint={canAccept ? t("panel.time.moveHint", { when: proposed }) : t("panel.quote.notNow")} selected={choice === "accept"} onPress={() => setChoice("accept")} disabled={!canAccept || sending} />
            <OptionCard title={t("panel.time.declineOpt")} hint={t("panel.time.declineHint")} selected={choice === "decline"} onPress={() => setChoice("decline")} disabled={!canDecline || sending} />
          </View>
          {choice === "accept" && canAccept ? <Button label={t("panel.time.acceptBtn")} onPress={() => setConfirming("accept")} loading={sending} /> : null}
          {choice === "decline" ? <Button label={t("panel.time.declineBtn")} variant="warning" onPress={() => setConfirming("decline")} loading={sending} /> : null}
        </>
      ) : null}
      <DangerDialog
        visible={!!confirming}
        tone={copy.tone}
        armDelayMs={CONFIRM_ARM_MS}
        title={copy.title}
        message={copy.message}
        confirmLabel={copy.confirm}
        cancelLabel={copy.cancel}
        onConfirm={() => void send()}
        onCancel={() => setConfirming(undefined)}
      />
    </View>
  );
}
