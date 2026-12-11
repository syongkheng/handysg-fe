import type { EarningsItem } from "@/api/handyman";
import { formatFee } from "@/features/jobs/jobFormat";
import { inEnglish, t, tn } from "@/i18n";

/** "1 job", "3 jobs". */
export const jobsText = (n: number) => tn("handyman.earn.jobs", n);

/** What a finished job's quote was made of, as label and amount, leaving out parts that cost nothing. */
export function breakdownRows(item: Pick<EarningsItem, "callOutFeeCents" | "labourCents" | "partsCents">): { label: string; amount: string }[] {
  return [
    { label: t("handyman.earn.callOut"), cents: item.callOutFeeCents },
    { label: t("panel.quote.labour"), cents: item.labourCents },
    { label: t("panel.quote.parts"), cents: item.partsCents },
  ]
    .filter((r) => r.cents > 0)
    .map((r) => ({ label: r.label, amount: formatFee(r.cents) }));
}

/** Always shown under the figures: they are quotes, not money held or paid by HandySG. */
export const earningsNote = (): string => t("handyman.earn.note");

/** The same in English (a stable reference for tests). */
export const EARNINGS_NOTE = inEnglish(() => t("handyman.earn.note"));
