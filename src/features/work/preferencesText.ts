import type { HandymanPreferences } from "@/api/preferences";

/** "Standby on · 3 districts", for the Work tab. */
export function preferencesSummary({ onStandby, districts }: Pick<HandymanPreferences, "onStandby" | "districts">): string {
  const where = districts.length === 0 ? "All districts" : `${districts.length} preferred ${districts.length === 1 ? "district" : "districts"}`;
  return `Standby ${onStandby ? "on" : "off"} · ${where}`;
}

/** What standby means, word for word what the server does. */
export const standbyMeaning = (alertEmailMinutes: number): readonly string[] => [
  "HandySG emails you when an urgent job in your approved trades opens, in your preferred districts (all districts if none chosen).",
  `At most one such email every ${alertEmailMinutes} minutes. It isn’t guaranteed, and the email names only the trade. There’s no standby fee or rate.`,
];

export const DISTRICTS_MEANING = "Preferred districts never hide jobs. Available jobs in them are listed first, after urgent ones, and marked.";
