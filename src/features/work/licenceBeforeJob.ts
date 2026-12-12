import { t } from "@/i18n";

/** 409: the handyman's licence ends before the job's day (accept, offer or being chosen). */
export const LICENCE_BEFORE_JOB = "licence_expires_before_job";

/** In plain words, in the language in use: never the licence's dates. */
export const licenceBeforeJobMessage = (): string => t("workjob.err.licenceBeforeJob");
