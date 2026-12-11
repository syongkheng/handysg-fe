import type { HandymanAction, HandymanJob } from "@/api/handymanJobs";
import { t } from "@/i18n";

/** The moves along a visit, one of which is the page's primary button. */
export type StepAction = Extract<HandymanAction, "ON_THE_WAY" | "ARRIVED" | "START" | "DONE">;
export type ConfirmedAction = StepAction | "CUSTOMER_NOT_HOME";

const ORDER: readonly StepAction[] = ["ARRIVED", "START", "DONE", "ON_THE_WAY"];

export function nextStep(actions: HandymanJob["actions"]): StepAction | undefined {
  return ORDER.find((a) => actions.includes(a));
}

export const STEP_LABEL: Record<StepAction, string> = {
  get ON_THE_WAY() {
    return t("workjob.step.ON_THE_WAY");
  },
  get ARRIVED() {
    return t("workjob.step.ARRIVED");
  },
  get START() {
    return t("workjob.step.START");
  },
  get DONE() {
    return t("workjob.step.DONE");
  },
};

/** What each confirmation says. All of them tell the customer something that can't be taken back. */
export function confirmCopy(action: ConfirmedAction, etaMinutes?: number, sharesLocation = false): { title: string; message: string; confirmLabel: string; tone: "primary" | "warning" } {
  switch (action) {
    case "ON_THE_WAY": {
      const seen = etaMinutes ? t("workjob.step.onWay.seenEta", { minutes: String(etaMinutes) }) : t("workjob.step.onWay.seen");
      return {
        title: t("workjob.step.onWay.title"),
        message: sharesLocation ? t("workjob.step.onWay.withShare", { seen }) : seen,
        confirmLabel: t("workjob.step.onWay.yes"),
        tone: "primary",
      };
    }
    case "ARRIVED":
      return { title: t("workjob.step.arrived.title"), message: t("workjob.step.arrived.msg"), confirmLabel: t("workjob.step.arrived.yes"), tone: "primary" };
    case "START":
      return { title: t("workjob.step.start.title"), message: t("workjob.step.start.msg"), confirmLabel: t("workjob.step.start.yes"), tone: "primary" };
    case "DONE":
      return { title: t("workjob.step.done.title"), message: t("workjob.step.done.msg"), confirmLabel: t("workjob.step.done.yes"), tone: "primary" };
    case "CUSTOMER_NOT_HOME":
      return { title: t("workjob.step.notHome.title"), message: t("workjob.step.notHome.msg"), confirmLabel: t("workjob.step.notHome.yes"), tone: "warning" };
  }
}
