import { t } from "@/i18n";

/**
 * Words for the Help and safety page. Every line must be true of the app today (see CLAUDE.md business
 * rules): no insurance, guarantees, prices or retention periods, and the app takes no money.
 */
export const BEFORE_ARRIVES: readonly { readonly title: string; readonly body: string }[] = [
  { get title() { return t("help.b1.t"); }, get body() { return t("help.b1.b"); } },
  { get title() { return t("help.b2.t"); }, get body() { return t("help.b2.b"); } },
  { get title() { return t("help.b3.t"); }, get body() { return t("help.b3.b"); } },
  { get title() { return t("help.b4.t"); }, get body() { return t("help.b4.b"); } },
];

export const IF_WRONG: readonly { readonly title: string; readonly body: string }[] = [
  { get title() { return t("help.w1.t"); }, get body() { return t("help.w1.b"); } },
  { get title() { return t("help.w2.t"); }, get body() { return t("help.w2.b"); } },
  { get title() { return t("help.w3.t"); }, get body() { return t("help.w3.b"); } },
];

/** English text, kept for tests; the page shows `t("help.noChannel")`. */
export const NO_CHANNEL = "In-app help: open the job and choose Report a problem."; // i18n-ok

export const FAQ: readonly { readonly title: string; readonly body: string }[] = [
  { get title() { return t("help.q1.t"); }, get body() { return t("help.q1.b"); } },
  { get title() { return t("help.q2.t"); }, get body() { return t("help.q2.b"); } },
  { get title() { return t("help.q3.t"); }, get body() { return t("help.q3.b"); } },
  { get title() { return t("help.q4.t"); }, get body() { return t("help.q4.b"); } },
  { get title() { return t("help.q5.t"); }, get body() { return t("help.q5.b"); } },
  { get title() { return t("help.q6.t"); }, get body() { return t("help.q6.b"); } },
  { get title() { return t("help.q7.t"); }, get body() { return t("help.q7.b"); } },
];

