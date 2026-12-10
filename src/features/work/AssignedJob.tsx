import type { ReactNode } from "react";
import { View } from "react-native";
import type { HandymanJob } from "@/api/handymanJobs";
import { AppText, Card, Section, StatusPill } from "@/components";
import { Notice } from "@/features/auth/Notice";
import { MessagesRow } from "@/features/chat/MessagesRow";
import { lastEvent } from "@/features/jobs/events";
import { FactRow } from "@/features/jobs/FactRow";
import { cancellationMessage, dayLabel, formatFee, formatWhen, isFinished, jobStatusPill, jobStepIndex, jobWaitingFor, sgDate, tradeName, whenLabel } from "@/features/jobs/jobFormat.en";
import { handymanPaymentNote, QuoteCard } from "@/features/jobs/QuoteCard";
import { StaffCloseNote } from "@/features/jobs/StaffCloseNote";
import { Timeline } from "@/features/jobs/Timeline";
import { HandymanPhotos } from "@/features/photos/HandymanPhotos";
import { useOpenOnce } from "@/hooks/useOpenOnce";
import { inEnglish } from "@/i18n";
import { space } from "@/theme";
import { AddressCard } from "./AddressCard";

/**
 * A job the handyman holds, or held: where it's got to, where to go and what was agreed. `children`
 * is what's asked of them right now, shown just under where it's got to.
 */
export function AssignedJob({ job, refresh, children, whenActions }: { job: HandymanJob; refresh: () => void; children?: ReactNode; /** Shown under "The job": changing when it is. */ whenActions?: ReactNode }) {
  const pill = jobStatusPill(job, "HANDYMAN");
  const open = useOpenOnce();
  const finished = isFinished(job.status);
  const cancelled = job.status === "CANCELLED";
  const quote = job.quote ?? job.approvedQuote;
  const notDone = job.status === "IN_PROGRESS" ? lastEvent(job.events, "NOT_DONE", "DONE") : undefined;
  const answered = lastEvent(job.events, "QUOTE_SENT", "QUOTE_DECLINED", "QUOTE_APPROVED");
  // Old news once the work is marked done.
  const declined = !finished && job.status !== "DONE" && answered?.type === "QUOTE_DECLINED";
  const travelLater = job.visitStatus === "NONE" && ["ACCEPTED", "QUOTED", "CONFIRMED"].includes(job.status) && !job.actions.includes("ON_THE_WAY") && job.urgency === "SCHEDULED" && !!job.scheduledDate && job.scheduledDate > sgDate();

  return (
    <>
      <View style={{ gap: space[3] }}>
        <StatusPill label={pill.label} tone={pill.tone} icon={pill.icon} />
        <AppText variant="2xl" accessibilityRole="header">
          {`${tradeName(job.trade)} job`}
        </AppText>
        {job.acceptedAt ? <AppText tone="textMuted">{`Accepted ${formatWhen(job.acceptedAt)}`}</AppText> : null}
      </View>

      {cancelled ? (
        <Notice tone="info" title={pill.label}>
          {cancellationMessage(job, "HANDYMAN")}
        </Notice>
      ) : (
        <Card>
          <Timeline current={jobStepIndex(job)} waitingFor={jobWaitingFor(job, "HANDYMAN")} />
          {travelLater ? <AppText variant="xs" tone="textMuted">{`You can set off from ${dayLabel(job.scheduledDate!).replace("Tomorrow", "tomorrow")}.`}</AppText> : null}
        </Card>
      )}

      {children}
      {job.approvalLapsed ? (
        <Notice tone="warning" title="Your approval for this trade has lapsed">
          You can’t quote, travel or start work on it. You can still finish up with what’s offered on this page.
        </Notice>
      ) : null}
      <StaffCloseNote events={job.events} />

      {notDone?.type === "NOT_DONE" ? (
        <Notice tone="info" title="The customer says it isn’t finished">
          {notDone.note ?? "Please check with the job again, then mark it done."}
        </Notice>
      ) : null}
      {declined ? (
        <Notice tone="info" title="Your quote was declined">
          {job.actions.includes("SEND_QUOTE") ? "You can send a new one." : "The earlier approved quote still stands."}
        </Notice>
      ) : null}

      {/* Always there: while nothing can be sent, the history stays readable. */}
      <MessagesRow label={job.canMessage ? "Message the customer" : "Read your messages"} unread={job.unreadMessages ?? 0} onPress={() => open({ pathname: "/work/[id]/messages", params: { id: job.id } })} />

      <Section title="Address">
        {job.address ? (
          <AddressCard address={job.address} customer={job.customer} />
        ) : (
          <Card>
            <AppText tone="textMuted">
              {job.status === "DONE" ? "The address is hidden now you’ve marked the job done. It comes back if the customer says it isn’t finished." : "The address is hidden now the job is finished."}
            </AppText>
          </Card>
        )}
      </Section>

      <Section title="The job">
        <Card>
          <AppText>{job.description}</AppText>
          <HandymanPhotos job={job} refresh={refresh} />
          <FactRow label="When" value={whenLabel(job)} />
          <FactRow label="Area" value={job.area} />
          {quote ? null : <FactRow label="Call-out fee" value={formatFee(job.callOutFeeCents)} />}
        </Card>
      </Section>

      {whenActions}

      {quote ? (
        <Section title="Your quote">
          <QuoteCard quote={quote} paymentNote={inEnglish(handymanPaymentNote)} />
          {job.quote?.status === "PENDING" && job.approvedQuote ? (
            <AppText variant="xs" tone="textMuted">{`Approved earlier: ${formatFee(job.approvedQuote.totalCents)}. It still stands if this one is declined.`}</AppText>
          ) : null}
        </Section>
      ) : null}
    </>
  );
}
