import { View } from "react-native";
import type { CustomerJob } from "@/api/jobs";
import { AppText, Button, Icon } from "@/components";
import { TRADES } from "@/features/home/trades";
import { t, tn, useT } from "@/i18n";
import { radius, size, space, useTheme } from "@/theme";
import { formatFee, jobWaitingFor, tradeName } from "./jobFormat";
import { offersOn } from "@/features/offers/offerText";
import { waitsOnCustomer } from "./needsYou";

type StepJob = Pick<CustomerJob, "status" | "trade" | "visitStatus" | "actions" | "quote"> & Partial<Pick<CustomerJob, "offerCount">>;

/** The part of the page the card's button brings into view. */
export type NextStepTarget = "quote" | "done" | "time" | "offers";

export interface NextStep {
  title: string;
  body: string;
  /** Set when the customer must answer something: the button takes them to it. */
  action?: { label: string; target: NextStepTarget };
}

/**
 * What the customer should do next, or what is happening and what comes after. Reads the job's
 * `actions` (the server decides them, `needsYou` reads them) and its status; it decides nothing.
 * Wording follows `jobWaitingFor`, with the timeline keeping the progress and this the action.
 */
export function nextStep(job: StepJob): NextStep {
  const trade = tradeName(job.trade).toLowerCase();
  const { visitStatus, actions } = job;
  const pending = job.quote?.status === "PENDING" ? job.quote : null;

  if (actions.includes("APPROVE_QUOTE") && pending) {
    return { title: t("jobpage.next.approve.title"), body: t("jobpage.next.approve.body", { trade, total: formatFee(pending.totalCents) }), action: { label: t("jobpage.next.approve.action"), target: "quote" } };
  }
  if (actions.includes("CONFIRM_DONE")) {
    return { title: t("jobpage.next.confirm.title"), body: t("jobpage.next.confirm.body", { trade }), action: { label: t("jobpage.next.confirm.action"), target: "done" } };
  }
  if (actions.includes("ACCEPT_TIME")) {
    return { title: t("jobpage.next.time.title"), body: t("jobpage.next.time.body", { trade }), action: { label: t("jobpage.next.time.action"), target: "time" } };
  }

  // Where no answer is due, the Timeline's own line, so the two never disagree.
  const waiting = jobWaitingFor(job) ?? "";
  switch (job.status) {
    case "OPEN": {
      // Offers on: handymen offer and the customer chooses (no one accepts by themselves).
      if (offersOn(job)) {
        const n = job.offerCount as number;
        return n > 0
          ? { title: tn("jobpage.next.offers.title", n), body: t("jobpage.next.offers.body"), action: { label: t("jobpage.next.offers.action"), target: "offers" } }
          : { title: t("jobpage.next.waitingOffers.title"), body: t("jobpage.next.waitingOffers.body", { trades: t(`trade.pl.${job.trade}`) }) };
      }
      return { title: t("jobpage.next.open.title", { who: TRADES.find((x) => x.id === job.trade)?.withArticle ?? t("job.aHandyman") }), body: t("jobpage.next.open.body") };
    }
    case "ACCEPTED":
      if (visitStatus === "ON_THE_WAY") return { title: t("jobpage.next.onWay.title", { trade }), body: t("jobpage.next.onWay.body") };
      if (visitStatus === "ARRIVED") return { title: t("jobpage.next.arrived.title", { trade }), body: t("jobpage.next.arrived.body") };
      return { title: t("jobpage.next.accepted.title", { trade }), body: t("jobpage.next.accepted.body") };
    case "QUOTED":
      return { title: t("jobpage.next.quoted.title"), body: waiting };
    case "CONFIRMED":
      if (visitStatus === "ON_THE_WAY") return { title: t("jobpage.next.onWay.title", { trade }), body: t("jobpage.next.confOnWay.body") };
      if (visitStatus === "ARRIVED") return { title: t("jobpage.next.arrived.title", { trade }), body: t("jobpage.next.confArrived.body") };
      return { title: t("jobpage.next.confirmed.title"), body: t("jobpage.next.confirmed.body", { trade }) };
    case "IN_PROGRESS":
      return { title: t("jobpage.next.progress.title"), body: t("jobpage.next.progress.body", { trade }) };
    case "DONE":
      return { title: t("jobpage.next.done.title", { trade }), body: waiting };
    case "COMPLETED":
      return { title: t("jobpage.next.completed.title"), body: t("jobpage.next.completed.body") };
    case "CANCELLED":
      return { title: t("jobpage.next.cancelled.title"), body: t("jobpage.next.cancelled.body") };
  }
}

/** The card at the top of the customer's job page: one thing to do (one button at most), else a plain line on what happens next. */
export function NextStepCard({ job, onGo }: { job: StepJob; onGo: (target: NextStepTarget) => void }) {
  const { color } = useTheme();
  const { t: tt } = useT();
  const step = nextStep(job);
  const mustAct = waitsOnCustomer(job) && !!step.action;
  return (
    <View
      testID="next-step-card"
      style={{
        gap: space[2],
        padding: space[4],
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: mustAct ? color.warning : color.border,
        backgroundColor: mustAct ? color.warningSubtle : color.surface,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: space[1] }}>
        <Icon name={mustAct ? "alert" : "activity"} size={size.iconXs} color={mustAct ? color.warningText : color.textMuted} />
        <AppText variant="xs" weight={600} tone={mustAct ? "warningText" : "textMuted"}>
          {mustAct ? tt("jobpage.next.needsYou") : tt("jobpage.next.whatsNext")}
        </AppText>
      </View>
      <AppText variant="lg" weight={700} accessibilityRole="header">
        {step.title}
      </AppText>
      <AppText>{step.body}</AppText>
      {step.action ? <Button label={step.action.label} onPress={() => onGo(step.action!.target)} /> : null}
    </View>
  );
}
