import { ApiError } from "@/api/ApiError";
import type { PaymentEntry, PaymentMethod, PaymentState, Statement, StatementSide } from "@/api/statements";
import { authErrorMessage } from "@/features/auth/authErrors";
import { formatDate, sgDate, tradeName } from "@/features/jobs/jobFormat";
import { money, t } from "@/i18n";

/** The words for the state of the two entries. Neutral: it never says anything was checked, and never shows the other side's amount. */
export function stateText(state: PaymentState, side: StatementSide): string {
  switch (state) {
    case "CUSTOMER_ONLY":
      return side === "CUSTOMER" ? t("statements.state.customerOnlyMine") : t("statements.state.customerOnlyOther");
    case "HANDYMAN_ONLY":
      return side === "HANDYMAN" ? t("statements.state.handymanOnlyMine") : t("statements.state.handymanOnlyOther");
    case "BOTH_AGREE":
      return t("statements.state.same");
    case "DIFFERENT":
      return t("statements.state.different");
    default:
      return t("statements.state.none");
  }
}

export const methodLabel = (m: PaymentMethod): string => t(`statements.method.${m}` as "statements.method.CASH");

/** The date a statement is filed under: when it was completed, else the booked day; null for an urgent job still waiting. */
export const statementDay = (s: Pick<Statement, "completedDate" | "scheduledDate">): string | null => s.completedDate ?? s.scheduledDate;

export const statementDateText = (s: Pick<Statement, "completedDate" | "scheduledDate">): string => {
  const d = statementDay(s);
  return d ? formatDate(d) : t("statements.urgentJob");
};

/** "PUB licence", or null for a trade with no licence. */
export const licenceText = (type: string): string | null => (type && type !== "NONE" ? t("statements.licence", { type }) : null);

/** 4500 → "45.00" for the amount field. */
export const amountInput = (cents: number): string => `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;

/**
 * Dollars typed by a person into cents: "45", "45.", ".5", "45.5", "4,5" (comma as the decimal mark), "1,200.00" and
 * "1.200,50" (grouping then decimals). Anything that could be read two ways ("1,200", "1.200") is refused rather than
 * guessed, as are blanks, zero, negatives and more than two decimals. Returns null for those.
 */
export function parseAmount(input: string): number | null {
  const v = input.trim().replace(/\s/g, "");
  let whole: string;
  let frac = "";
  let m: RegExpExecArray | null;
  if ((m = /^(\d{1,7})[.,]?$/.exec(v))) whole = m[1];
  else if ((m = /^(\d{0,7})[.,](\d{1,2})$/.exec(v))) [, whole, frac] = m;
  else if ((m = /^(\d{1,3}(?:,\d{3})+)\.(\d{1,2})$/.exec(v)) || (m = /^(\d{1,3}(?:\.\d{3})+),(\d{1,2})$/.exec(v))) {
    whole = m[1].replace(/[.,]/g, "");
    frac = m[2];
  } else if ((m = /^(\d{1,3}(?:,\d{3}){2,}|\d{1,3}(?:\.\d{3}){2,})$/.exec(v))) whole = m[1].replace(/[.,]/g, "");
  else return null;
  if (whole.length > 7) return null;
  const cents = Number(whole || 0) * 100 + Number(frac.padEnd(2, "0") || 0);
  return cents >= 1 ? cents : null;
}

const real = (iso: string): boolean => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === iso;
};

/** The earliest date the server accepts when the job was booked for a day: the day before. Unknown for an urgent job (the server checks). */
export function earliestPaidOn(scheduledDate: string | null): string | null {
  if (!scheduledDate || !real(scheduledDate)) return null;
  const [y, m, d] = scheduledDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
}

export interface EntryErrors {
  amount?: string;
  method?: string;
  date?: string;
}

/** Checks the form before it is sent; the server checks the same rules again. */
export function validateEntry(
  input: { amount: string; method: PaymentMethod | undefined; paidOn: string },
  scheduledDate: string | null,
  now: Date = new Date(),
): { entry: PaymentEntry; errors?: never } | { entry?: never; errors: EntryErrors } {
  const errors: EntryErrors = {};
  const amountCents = parseAmount(input.amount);
  if (amountCents === null) errors.amount = t("statements.err.amount");
  if (!input.method) errors.method = t("statements.err.method");
  const paidOn = input.paidOn.trim();
  const today = sgDate(0, now);
  const earliest = earliestPaidOn(scheduledDate);
  if (!real(paidOn)) errors.date = t("statements.err.dateFormat", { example: today });
  else if (paidOn > today) errors.date = t("statements.err.dateFuture");
  else if (earliest && paidOn < earliest) errors.date = t("statements.err.dateEarly", { date: earliest });
  if (errors.amount || errors.method || errors.date || amountCents === null || !input.method) return { errors };
  return { entry: { amountCents, method: input.method, paidOn } };
}

/** What went wrong saving, in plain words. */
/** A save refused because the statement changed under us (closed, or no corrections left): the page reloads it. */
export const isStale = (e: unknown): boolean => e instanceof ApiError && e.httpStatus === 409 && (e.code === "statement_closed" || e.code === "too_many_corrections");

export function statementErrorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.httpStatus === 409 && e.code === "statement_closed") return t("statements.err.closed");
    if (e.httpStatus === 409 && e.code === "too_many_corrections") return t("statements.err.tooMany");
    if (e.httpStatus === 404) return t("statements.unavailable");
    if (e.httpStatus === 403 && e.code === "handyman_not_approved") return t("statements.err.notApproved");
    if (e.httpStatus === 400 && e.fieldName === "amountCents") return t("statements.err.amountRange");
    if (e.httpStatus === 400 && e.fieldName === "paidOn") return t("statements.err.dateRange");
  }
  return authErrorMessage(e);
}

/** One line for an entry: "S$45.00 · Cash · 12 Dec 2026". */
export const entryLine = (e: PaymentEntry): string => t("statements.entryLine", { amount: money(e.amountCents), method: methodLabel(e.method), date: formatDate(e.paidOn) });

/**
 * The plain text the Share button hands to the system share sheet. It holds only what the statement page shows
 * to this person: the job, the amounts, the handyman's username and licence type (customer view), this person's own
 * entry and the fixed wording. Never an address, a description, the other side's entry or a full name.
 */
export function shareText(s: Statement, side: StatementSide): string {
  const lines = [
    t("statements.share.line.title"),
    t("statements.share.line.service", { trade: tradeName(s.trade) }),
  ];
  const day = statementDay(s);
  if (day) lines.push(t("statements.share.line.date", { date: formatDate(day) }));
  lines.push(
    t("statements.share.line.callOut", { amount: money(s.callOutFeeCents) }),
    t("statements.share.line.labour", { amount: money(s.labourCents) }),
    t("statements.share.line.parts", { amount: money(s.partsCents) }),
    t("statements.share.line.total", { amount: money(s.totalCents) }),
  );
  if (side === "CUSTOMER" && s.counterpart) {
    lines.push(t("statements.share.line.handyman", { username: s.counterpart.username, licence: licenceText(s.counterpart.licenceType) ?? tradeName(s.trade) }));
  }
  if (s.myEntry) lines.push(t("statements.share.line.mine", { entry: entryLine(s.myEntry) }));
  lines.push("", t("statements.disclaimer"));
  return lines.join("\n");
}
