import type { AdminSupportItem } from "@/api/adminSupport";
import type { SupportCategory, SupportStatus } from "@/api/support";
import type { PillTone } from "@/components";

/** Staff words (English only, like the rest of Admin). */
const CATEGORIES: Record<SupportCategory, string> = {
  PAYMENT_RECORD: "A payment record",
  ACCOUNT: "My account",
  HOW_DO_I: "How do I",
  FEEDBACK: "Feedback",
  OTHER: "Other",
};
export const supportCategory = (c: string): string => (Object.prototype.hasOwnProperty.call(CATEGORIES, c) ? CATEGORIES[c as SupportCategory] : "Other");

export const SUPPORT_FILTERS: readonly { value: SupportStatus; label: string }[] = [
  { value: "OPEN", label: "Open" },
  { value: "REPLIED", label: "Replied" },
  { value: "CLOSED", label: "Closed" },
];

export const supportPill = (s: SupportStatus): { label: string; tone: PillTone } =>
  s === "REPLIED" ? { label: "Replied", tone: "success" } : s === "CLOSED" ? { label: "Closed", tone: "neutral" } : { label: "Open", tone: "info" };

/** The username and role only; never anything else about the person. */
export const supportWho = (r: Pick<AdminSupportItem, "user" | "userRole">): string => `${r.user?.username ?? "Account deleted"} (${r.userRole === "HANDYMAN" ? "handyman" : "customer"})`;
/** What the server's two booleans say, in plain words. `aged` is the server's limit (the server's limit). */
export const AGED_LABEL = "Waiting a long time";
export const PRIORITY_LABEL = "Priority";
