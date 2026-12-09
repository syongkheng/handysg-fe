import type { HandymanAction, HandymanJob } from "@/api/handymanJobs";

/** The moves along a visit, one of which is the page's primary button. */
export type StepAction = Extract<HandymanAction, "ON_THE_WAY" | "ARRIVED" | "START" | "DONE">;
export type ConfirmedAction = StepAction | "CUSTOMER_NOT_HOME";

const ORDER: readonly StepAction[] = ["ARRIVED", "START", "DONE", "ON_THE_WAY"];

export function nextStep(actions: HandymanJob["actions"]): StepAction | undefined {
  return ORDER.find((a) => actions.includes(a));
}

export const STEP_LABEL: Record<StepAction, string> = {
  ON_THE_WAY: "I’m on my way",
  ARRIVED: "I’ve arrived",
  START: "Start work",
  DONE: "Mark as done",
};

/** What each confirmation says. All of them tell the customer something that can't be taken back. */
export function confirmCopy(action: ConfirmedAction, etaMinutes?: number, sharesLocation = false): { title: string; message: string; confirmLabel: string; tone: "primary" | "warning" } {
  switch (action) {
    case "ON_THE_WAY": {
      const seen = etaMinutes ? `They’ll see that you’re on your way, about ${etaMinutes} minutes by your estimate.` : "They’ll see that you’re on your way.";
      return {
        title: "Tell the customer you’re on your way?",
        message: sharesLocation
          ? `${seen} They’ll also see where you are on a map until you arrive, even when your screen is off. Next, your phone asks to use your location. You can say no and still set off.`
          : seen,
        confirmLabel: "Yes, I’m on my way",
        tone: "primary",
      };
    }
    case "ARRIVED":
      return { title: "Have you arrived?", message: "The customer will see that you’re there.", confirmLabel: "Yes, I’ve arrived", tone: "primary" };
    case "START":
      return { title: "Start the work?", message: "Once work starts, neither of you can cancel this job in the app.", confirmLabel: "Yes, start work", tone: "primary" };
    case "DONE":
      return {
        title: "Is the work finished?",
        message: "The customer will be asked to confirm. The address is hidden from you, unless they say it isn’t finished.",
        confirmLabel: "Yes, mark it done",
        tone: "primary",
      };
    case "CUSTOMER_NOT_HOME":
      return {
        title: "Close this job?",
        message: "Only do this if no one is home. The job is cancelled, the customer is told why and you no longer see the address.",
        confirmLabel: "Yes, no one is home",
        tone: "warning",
      };
  }
}
