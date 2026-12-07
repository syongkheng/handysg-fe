/** Up to S$9,999,999.99, with at most two decimal places. */
const AMOUNT = /^(?:\d{1,7}(?:\.\d{0,2})?|\.\d{1,2})$/;

/**
 * What was typed in a S$ field, in cents: "80" → 8000, "39.5" → 3950, empty → 0. Undefined if it
 * isn't an amount. Worked out on the digits, so no floating-point rounding.
 */
export function parseAmount(text: string): number | undefined {
  const t = text.trim();
  if (!t) return 0;
  if (!AMOUNT.test(t)) return undefined;
  const [dollars, cents = ""] = t.split(".");
  return Number(dollars || "0") * 100 + Number(`${cents}00`.slice(0, 2));
}

/** 3950 → "39.50", for filling a field with an earlier amount. */
export const amountText = (cents: number): string => (cents / 100).toFixed(2);
