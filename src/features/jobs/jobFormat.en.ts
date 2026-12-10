/**
 * The wording helpers of `jobFormat.ts`, always in English. Screens whose own sentences are not translated yet
 * (see docs/i18n.md) import from here, so a sentence never mixes English with a translated trade or date.
 * When a screen is converted, switch its import back to `./jobFormat` and use `t`.
 */
import { inEnglish } from "@/i18n";
import * as f from "./jobFormat";

const en =
  <A extends unknown[], R>(fn: (...a: A) => R) =>
  (...a: A): R =>
    inEnglish(() => fn(...a));

export type { JobPill, JobProgress, JobSide } from "./jobFormat";
export { isFinished, jobStepIndex, jobTitle, formatAddress, sgDate, JOB_STEPS } from "./jobFormat";
export const TIME_SLOT_LABELS = inEnglish(() => ({ ...f.TIME_SLOT_LABELS }));
export const dayChip = en(f.dayChip);
export const dayLabel = en(f.dayLabel);
export const formatDate = en(f.formatDate);
export const formatPostedAt = en(f.formatPostedAt);
export const formatWhen = en(f.formatWhen);
export const jobStatusTime = en(f.jobStatusTime);
export const jobWaitingFor = en(f.jobWaitingFor);
export const postedAgo = en(f.postedAgo);
export const openForText = en(f.openForText);
export const eligibleLine = en(f.eligibleLine);
export const etaText = en(f.etaText);
export const jobStageLabel = en(f.jobStageLabel);
export const formatFee = en(f.formatFee);
export const tradeName = en(f.tradeName);
export const whenLabel = en(f.whenLabel);
export const photoCountText = en(f.photoCountText);
export const jobStatusPill = en(f.jobStatusPill);
export const cancellationMessage = en(f.cancellationMessage);
export const handymanName = en(f.handymanName);
export const formatExpiry = en(f.formatExpiry);
export const expiryLine = en(f.expiryLine);
