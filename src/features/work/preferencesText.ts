import type { HandymanPreferences } from "@/api/preferences";
import { t, tn } from "@/i18n";

/** "Standby on · 3 districts", for the Work tab. */
export function preferencesSummary({ onStandby, districts }: Pick<HandymanPreferences, "onStandby" | "districts">): string {
  const where = districts.length === 0 ? t("workjob.prefs.allDistricts") : tn("workjob.prefs.preferredN", districts.length);
  return t(onStandby ? "workjob.prefs.summaryOn" : "workjob.prefs.summaryOff", { where });
}

/** What standby means, word for word what the server does. */
export const standbyMeaning = (alertEmailMinutes: number): readonly string[] => [t("workjob.prefs.meaning1"), t("workjob.prefs.meaning2", { minutes: String(alertEmailMinutes) })];

export const districtsMeaning = (): string => t("workjob.prefs.districtsMeaning");
