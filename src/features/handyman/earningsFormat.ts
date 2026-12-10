import type { EarningsItem } from "@/api/handyman";
import { formatFee } from "@/features/jobs/jobFormat";

/** "1 job", "3 jobs". */
export const jobsText = (n: number) => `${n} ${n === 1 ? "job" : "jobs"}`;

/** What a finished job's quote was made of, as label and amount, leaving out parts that cost nothing. */
export function breakdownRows(item: Pick<EarningsItem, "callOutFeeCents" | "labourCents" | "partsCents">): { label: string; amount: string }[] {
  return [
    { label: "Call-out fee", cents: item.callOutFeeCents },
    { label: "Labour", cents: item.labourCents },
    { label: "Parts", cents: item.partsCents },
  ]
    .filter((r) => r.cents > 0)
    .map((r) => ({ label: r.label, amount: formatFee(r.cents) }));
}

/** Always shown under the figures: they are quotes, not money held or paid by HandySG. */
export const EARNINGS_NOTE = "These are the quoted amounts of jobs your customers confirmed. HandySG doesn’t take payment in the app yet; customers pay you directly.";
