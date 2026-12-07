import { ApiError } from "@/api/ApiError";
import { authApi, type AuthTokens } from "@/api/auth";
import { tokenStore } from "./tokenStore";

let inFlight: Promise<AuthTokens | null> | null = null;

const refused = (e: unknown) => e instanceof ApiError && e.httpStatus >= 400 && e.httpStatus < 500;

/**
 * Exchanges the saved refresh token for new tokens and saves the new refresh token. The server rotates
 * the refresh token, so only one exchange may run at a time: every caller (the app's session, a
 * location ping started by the system) shares the one in flight. If the server refuses the token we
 * used, but a newer one was saved meanwhile, that one is tried before giving up.
 * Null: nothing is saved. Throws ApiError 4xx when refused, anything else when it can't be told (offline).
 */
export function refreshSession(): Promise<AuthTokens | null> {
  inFlight ??= (async () => {
    try {
      const saved = await tokenStore.get();
      if (!saved) return null;
      let tokens: AuthTokens;
      try {
        tokens = await authApi.refresh(saved);
      } catch (e) {
        const latest = refused(e) ? await tokenStore.get().catch(() => null) : null;
        if (!latest || latest === saved) throw e;
        tokens = await authApi.refresh(latest);
      }
      await tokenStore.set(tokens.refreshToken);
      return tokens;
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}
