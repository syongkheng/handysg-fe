import type { ReportCategory } from "@/api/reports";
import type { JobSide } from "@/features/jobs/jobFormat";

/** The reasons offered, in each side's words. */
export const REPORT_CATEGORIES: Record<JobSide, readonly { value: ReportCategory; title: string; hint: string }[]> = {
  CUSTOMER: [
    { value: "NO_SHOW", title: "They didn’t turn up", hint: "Or kept putting it off" },
    { value: "QUALITY", title: "The work isn’t right", hint: "Unfinished, faulty or damaged something" },
    { value: "PRICE", title: "Price or payment", hint: "Such as asking for more than the quote" },
    { value: "BEHAVIOUR", title: "How they behaved", hint: "Rude, dishonest or pushy" },
    { value: "SAFETY", title: "Safety", hint: "Something made you or others unsafe" },
    { value: "OTHER", title: "Something else", hint: "Anything not listed above" },
  ],
  HANDYMAN: [
    { value: "NO_SHOW", title: "The customer wasn’t there", hint: "Or couldn’t be reached" },
    { value: "QUALITY", title: "A dispute about the work", hint: "Such as whether it’s finished" },
    { value: "PRICE", title: "Price or payment", hint: "Such as not being paid" },
    { value: "BEHAVIOUR", title: "How they behaved", hint: "Rude, dishonest or pushy" },
    { value: "SAFETY", title: "Safety", hint: "Something made you or others unsafe" },
    { value: "OTHER", title: "Something else", hint: "Anything not listed above" },
  ],
};

export const categoryTitle = (category: ReportCategory, side: JobSide): string => REPORT_CATEGORIES[side].find((c) => c.value === category)?.title ?? "Something else";
