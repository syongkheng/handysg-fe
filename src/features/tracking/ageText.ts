import { t, tn } from "@/i18n";

/** "just now", "12 seconds ago", "3 minutes ago": how old a position is. */
export function ageText(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s <= 1) return t("tracking.justNow");
  if (s < 60) return t("tracking.secondsAgo", { n: String(s) });
  return tn("tracking.minutesAgo", Math.floor(s / 60));
}
