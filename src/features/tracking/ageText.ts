/** "just now", "12 seconds ago", "3 minutes ago": how old a position is. */
export function ageText(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s <= 1) return "just now";
  if (s < 60) return `${s} seconds ago`;
  const m = Math.floor(s / 60);
  return m === 1 ? "1 minute ago" : `${m} minutes ago`;
}
