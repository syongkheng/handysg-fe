import type { ReportCategory } from "@/api/reports";
import type { JobSide } from "@/features/jobs/jobFormat";
import { t } from "@/i18n";

const VALUES: readonly ReportCategory[] = ["NO_SHOW", "QUALITY", "PRICE", "BEHAVIOUR", "SAFETY", "OTHER"];

/** The reasons offered, in each side's words. */
export function reportCategories(side: JobSide): readonly { value: ReportCategory; title: string; hint: string }[] {
  return VALUES.map((value) => ({ value, title: t(`report.cat.${side}.${value}`), hint: t(`report.cat.${side}.${value}.hint`) }));
}

export const categoryTitle = (category: ReportCategory, side: JobSide): string => reportCategories(side).find((c) => c.value === category)?.title ?? t(`report.cat.${side}.OTHER`);
