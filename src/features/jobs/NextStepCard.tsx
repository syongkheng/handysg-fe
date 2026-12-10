import { View } from "react-native";
import type { CustomerJob } from "@/api/jobs";
import { AppText, Button, Icon } from "@/components";
import { radius, size, space, useTheme } from "@/theme";
import { formatFee, jobWaitingFor, tradeName } from "./jobFormat";
import { offerCountText, offersOn } from "@/features/offers/offerText";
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
    return { title: "Approve the quote", body: `Your ${trade} quoted ${formatFee(pending.totalCents)} in total. Check it, then approve or decline. No work starts until you approve.`, action: { label: "Review the quote", target: "quote" } };
  }
  if (actions.includes("CONFIRM_DONE")) {
    return { title: "Confirm the job is done", body: `Your ${trade} says the work is finished. Tell us if it is, or send it back.`, action: { label: "Is it done?", target: "done" } };
  }
  if (actions.includes("ACCEPT_TIME")) {
    return { title: "Answer the new time", body: `Your ${trade} suggested a different time. Nothing changes until you accept.`, action: { label: "See the proposal", target: "time" } };
  }

  // Where no answer is due, the Timeline's own line, so the two never disagree.
  const waiting = jobWaitingFor(job) ?? "";
  switch (job.status) {
    case "OPEN": {
      // Offers on: handymen offer and the customer chooses (no one accepts by themselves).
      if (offersOn(job)) {
        const n = job.offerCount as number;
        return n > 0
          ? { title: `${offerCountText(n)} to review`, body: "Look them over, message anyone you like, then choose one. The job is only locked to a handyman once you choose.", action: { label: "Review offers", target: "offers" } }
          : { title: "Waiting for offers", body: `${tradeName(job.trade)}s who can see your job can offer to do it. There’s nothing to do yet. You choose who does it.` };
      }
      return { title: `Waiting for a ${trade}`, body: "There’s nothing to do yet. Once one accepts, the job is locked to them and they send you a quote." };
    }
    case "ACCEPTED":
      if (visitStatus === "ON_THE_WAY") return { title: `Your ${trade} is on the way`, body: "They’ll send a quote when they’ve seen the job. You approve it before any work starts." };
      if (visitStatus === "ARRIVED") return { title: `Your ${trade} has arrived`, body: "They’re looking at the job. Next, they send you a quote to approve." };
      return { title: `Your ${trade} accepted`, body: "Next, they send you a quote. You approve it before any work starts." };
    case "QUOTED":
      return { title: "Your quote is waiting", body: waiting };
    case "CONFIRMED":
      if (visitStatus === "ON_THE_WAY") return { title: `Your ${trade} is on the way`, body: "You approved the quote. Work starts when they get there." };
      if (visitStatus === "ARRIVED") return { title: `Your ${trade} has arrived`, body: "You approved the quote. They’ll start the work now." };
      return { title: "Quote approved", body: `Next, your ${trade} comes on the day you booked and starts the work.` };
    case "IN_PROGRESS":
      return { title: "The work is under way", body: `When your ${trade} has finished, you’ll be asked to confirm it’s done.` };
    case "DONE":
      return { title: `Your ${trade} says it’s done`, body: waiting };
    case "COMPLETED":
      return { title: "The job is done", body: "You confirmed it. Pay the handyman directly if you haven’t yet." };
    case "CANCELLED":
      return { title: "This job is closed", body: "Nothing more to do. You can book again if you still need help." };
  }
}

/** The card at the top of the customer's job page: one thing to do (one button at most), else a plain line on what happens next. */
export function NextStepCard({ job, onGo }: { job: StepJob; onGo: (target: NextStepTarget) => void }) {
  const { color } = useTheme();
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
          {mustAct ? "Needs you" : "What’s next"}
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
