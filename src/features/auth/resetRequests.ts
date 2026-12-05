/** The server sends at most one reset code a minute for an account. */
export const RESEND_COOLDOWN_SECONDS = 60;

const asked = new Map<string, { challengeId: string; at: number }>();
const key = (username: string) => username.toLowerCase();

/**
 * The last reset code asked for per username, kept in memory only. Asking again within a minute
 * sends nothing and answers with an id no code will ever match, so the earlier id has to be used.
 * Every username is treated alike: this says nothing about which accounts exist.
 */
export const resetRequests = {
  remember(username: string, challengeId: string) {
    asked.set(key(username), { challengeId, at: Date.now() });
  },
  /** The request made less than a minute ago, with the seconds left before another can be made. */
  recent(username: string): { challengeId: string; secondsLeft: number } | undefined {
    const last = asked.get(key(username));
    if (!last) return undefined;
    const secondsLeft = Math.ceil(RESEND_COOLDOWN_SECONDS - (Date.now() - last.at) / 1000);
    return secondsLeft > 0 ? { challengeId: last.challengeId, secondsLeft } : undefined;
  },
  /** Once its code has been used. */
  forget(username: string) {
    asked.delete(key(username));
  },
  clear() {
    asked.clear();
  },
};
