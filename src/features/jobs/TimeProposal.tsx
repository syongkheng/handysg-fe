import { useState } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import type { TimeChange, TimeChangeAnswer, TimeSlot, JobUrgency, VisitStatus } from "@/api/jobs";
import { AppText, Button, Card, Section, StatusPill } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { OptionCard } from "@/features/account/OptionCard";
import { Notice } from "@/features/auth/Notice";
import { space } from "@/theme";
import { CONFIRM_ARM_MS } from "./confirmArm";
import { FactRow } from "./FactRow";
import { whenLabel, type JobSide } from "./jobFormat";
import { timeErrorMessage, timeInSentence, timeLabel } from "./timeWording";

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
  const [error, setError] = useState<string>();
  const proposal = job.timeChange;
  const failure = error ? <Notice title="Couldn’t update the time">{error}</Notice> : null;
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
      <Section title={mine ? "Your proposed time" : "New time proposed"}>
      <Card>
        {mine ? <StatusPill label="Waiting for a reply" tone="info" icon="activity" /> : <StatusPill label="Needs your answer" tone="warning" icon="alert" />}
        <FactRow label="Booked now" value={whenLabel(job)} />
        <FactRow label="Proposed" value={timeLabel(proposal.scheduledDate, proposal.timeSlot)} />
        <AppText variant="xs" tone="textMuted">
          {mine ? `The booked time stands until ${other} accepts.` : `${other.charAt(0).toUpperCase()}${other.slice(1)} suggests this. The booked time stands unless you accept.`}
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
  const [choice, setChoice] = useState<TimeChangeAnswer>();
  const [confirming, setConfirming] = useState<TimeChangeAnswer>();
  const [sending, setSending] = useState(false);
  const canAccept = job.actions.includes("ACCEPT_TIME");
  const canDecline = job.actions.includes("DECLINE_TIME");
  const proposed = timeInSentence(proposal.scheduledDate, proposal.timeSlot);
  const booked = job.urgency === "URGENT" ? "urgent, as soon as possible" : whenLabel(job).replace(/^(Today|Tomorrow)/, (w) => w.toLowerCase());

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
          title: `Move the job to ${proposed}?`,
          message: `${job.urgency === "URGENT" ? "It stops being urgent and becomes a booked visit. The call-out fee stays the same." : `This replaces ${booked}.`}${job.visitStatus === "NONE" ? "" : " The travel update is cleared."}`,
          confirm: "Yes, move it",
          cancel: "Not yet",
        }
      : confirming === "decline"
        ? { tone: "warning" as const, title: "Keep the booked time?", message: `${other.charAt(0).toUpperCase()}${other.slice(1)} is told you declined. The job stays ${booked}.`, confirm: "Yes, decline", cancel: "Not yet" }
        : { tone: "warning" as const, title: "Withdraw your proposal?", message: `The job stays ${booked}. You can propose another time later.`, confirm: "Yes, withdraw", cancel: "Keep it" };

  return (
    <View style={{ gap: space[3] }}>
      {mine ? (
        job.actions.includes("WITHDRAW_TIME") ? (
          <Button label="Withdraw proposal" variant="secondary" height="compact" onPress={() => setConfirming("withdraw")} loading={sending} />
        ) : null
      ) : canAccept || canDecline ? (
        <>
          <View accessibilityRole="radiogroup" accessibilityLabel="Your answer to the new time" style={{ gap: space[3] }}>
            <OptionCard title="Accept the new time" hint={canAccept ? `Move it to ${proposed}` : "Not available right now"} selected={choice === "accept"} onPress={() => setChoice("accept")} disabled={!canAccept || sending} />
            <OptionCard title="Decline it" hint="Keep the booked time" selected={choice === "decline"} onPress={() => setChoice("decline")} disabled={!canDecline || sending} />
          </View>
          {choice === "accept" && canAccept ? <Button label="Accept new time" onPress={() => setConfirming("accept")} loading={sending} /> : null}
          {choice === "decline" ? <Button label="Decline new time" variant="warning" onPress={() => setConfirming("decline")} loading={sending} /> : null}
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
