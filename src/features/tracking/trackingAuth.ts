import { ApiError } from "@/api/ApiError";
import { authApi } from "@/api/auth";
import { setSessionRecovery } from "@/api/client";
import { tokenStore } from "@/auth/tokenStore";

/**
 * The access token for a location ping. While the app's session is alive (SessionProvider binds
 * itself here) that is its token, renewed by the API client on a 401. When the system started the
 * app only to deliver a location there is no session: the saved refresh token gets a token of its own.
 */
let live: (() => string | null) | null = null;
let headless: string | null = null;
let renewing: Promise<string | null> | null = null;

/** SessionProvider: tell this module where the current access token is (null on unmount). */
export function bindLiveSession(read: (() => string | null) | null) {
  live = read;
  if (read) headless = null;
}

async function renewHeadless(): Promise<string | null> {
  renewing ??= (async () => {
    try {
      const saved = await tokenStore.get();
      if (!saved) return null;
      const tokens = await authApi.refresh(saved);
      await tokenStore.set(tokens.refreshToken);
      headless = tokens.accessToken;
      return headless;
    } catch (e) {
      // Refused (expired, revoked, deleted): no session. Anything else (offline, phone locked) throws, so the ping is dropped.
      if (e instanceof ApiError && e.httpStatus >= 400 && e.httpStatus < 500) {
        headless = null;
        return null;
      }
      throw e;
    } finally {
      renewing = null;
    }
  })();
  return renewing;
}

/** Null: there is no session (signed out), so nothing may be sent. Throws if it can't be told right now. */
export async function getSharingToken(): Promise<string | null> {
  if (live) return live();
  if (!headless) {
    const token = await renewHeadless();
    if (token) setSessionRecovery(async () => renewHeadless());
    return token;
  }
  return headless;
}

/** Sharing ended: don't keep a token of our own around. */
export function forgetSharingSession() {
  headless = null;
}
