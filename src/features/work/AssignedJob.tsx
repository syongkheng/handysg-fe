import type { ReactNode } from "react";
import { View } from "react-native";
import type { HandymanJob } from "@/api/handymanJobs";
import { AppText, Card, Section, StatusPill } from "@/components";
import { Notice } from "@/features/auth/Notice";
import { MessagesRow } from "@/features/chat/MessagesRow";
import { lastEvent } from "@/features/jobs/events";
import { FactRow } from "@/features/jobs/FactRow";
import { cancellationMessage, dayLabel, formatFee, formatWhen, isFinished, jobStatusPill, jobStepIndex, jobWaitingFor, sgDate, tradeName, whenLabel } from "@/features/jobs/jobFormat";
import { handymanPaymentNote, QuoteCard } from "@/features/jobs/QuoteCard";
import { StaffCloseNote } from "@/features/jobs/StaffCloseNote";
import { Timeline } from "@/features/jobs/Timeline";
import { HandymanPhotos } from "@/features/photos/HandymanPhotos";
import { useOpenOnce } from "@/hooks/useOpenOnce";
import { t as tg, useT } from "@/i18n";
import { space } from "@/theme";
import { AddressCard } from "./AddressCard";

/** "tomorrow" in the middle of a sentence; other days as written. */
function setOffDay(date: string): string {
  const label = dayLabel(date);
  return label === tg("job.date.tomorrow") ? tg("job.date.tomorrowLower") : label;
}

/**
 * A job the handyman holds, or held: where it's got to, where to go and what was agreed. `children`
 * is what's asked of them right now, shown just under where it's got to.
 */
export function AssignedJob({ job, refresh, children, whenActions }: { job: HandymanJob; refresh: () => void; children?: ReactNode; /** Shown under "The job": changing when it is. */ whenActions?: ReactNode }) {
  const { t } = useT();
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
          {t("workjob.tradeJob", { trade: tradeName(job.trade) })}
        </AppText>
        {job.acceptedAt ? <AppText tone="textMuted">{t("workjob.acceptedWhen", { when: formatWhen(job.acceptedAt) })}</AppText> : null}
      </View>

      {cancelled ? (
        <Notice tone="info" title={pill.label}>
          {cancellationMessage(job, "HANDYMAN")}
        </Notice>
      ) : (
        <Card>
          <Timeline current={jobStepIndex(job)} waitingFor={jobWaitingFor(job, "HANDYMAN")} />
          {travelLater ? <AppText variant="xs" tone="textMuted">{t("workjob.setOffFrom", { day: setOffDay(job.scheduledDate!) })}</AppText> : null}
        </Card>
      )}

      {children}
      {job.approvalLapsed ? (
        <Notice tone="warning" title={t("workjob.lapsedTitle")}>
          {t("workjob.lapsedBody")}
        </Notice>
      ) : null}
      <StaffCloseNote events={job.events} />

      {notDone?.type === "NOT_DONE" ? (
        <Notice tone="info" title={t("workjob.notDoneTitle")}>
          {notDone.note ?? t("workjob.notDoneNote")}
        </Notice>
      ) : null}
      {declined ? (
        <Notice tone="info" title={t("workjob.declinedTitle")}>
          {job.actions.includes("SEND_QUOTE") ? t("workjob.declinedCanSend") : t("workjob.declinedStands")}
        </Notice>
      ) : null}

      {/* Always there: while nothing can be sent, the history stays readable. */}
      <MessagesRow label={job.canMessage ? t("workjob.msgCustomer") : t("workjob.readMessages")} unread={job.unreadMessages ?? 0} onPress={() => open({ pathname: "/work/[id]/messages", params: { id: job.id } })} />

      <Section title={t("workjob.address")}>
        {job.address ? (
          <AddressCard address={job.address} customer={job.customer} />
        ) : (
          <Card>
            <AppText tone="textMuted">
              {job.status === "DONE" ? t("workjob.addressHiddenDone") : t("workjob.addressHidden")}
            </AppText>
          </Card>
        )}
      </Section>

      <Section title={t("workjob.theJob")}>
        <Card>
          <AppText>{job.description}</AppText>
          <HandymanPhotos job={job} refresh={refresh} />
          <FactRow label={t("workjob.when")} value={whenLabel(job)} />
          <FactRow label={t("workjob.area")} value={job.area} />
          {quote ? null : <FactRow label={t("workjob.callOutFee")} value={formatFee(job.callOutFeeCents)} />}
        </Card>
      </Section>

      {whenActions}

      {quote ? (
        <Section title={t("workjob.yourQuote")}>
          <QuoteCard quote={quote} paymentNote={handymanPaymentNote()} />
          {job.quote?.status === "PENDING" && job.approvedQuote ? (
            <AppText variant="xs" tone="textMuted">{t("workjob.approvedEarlier", { total: formatFee(job.approvedQuote.totalCents) })}</AppText>
          ) : null}
        </Section>
      ) : null}
    </>
  );
}
