import { ApiError } from "@/api/ApiError";
import { setSessionRecovery } from "@/api/client";
import { refreshSession } from "@/auth/refreshSession";

/**
 * The access token for a location ping. While the app's session is alive (SessionProvider binds
 * itself here) that is its token, renewed by the API client on a 401. When the system started the
 * app only to deliver a location there is no session: the saved refresh token gets a token of its own.
 * Both go through refreshSession, so only one refresh runs at a time.
 */
let live: (() => string | null) | null = null;
let liveSignedOut: (() => boolean) | null = null;
let headless: string | null = null;

/**
 * SessionProvider: tell this module where the current access token is (null on unmount), and whether
 * the session is really over (explicit sign-out, a refusal, no saved login) as against still being restored.
 */
export function bindLiveSession(read: (() => string | null) | null, signedOut: () => boolean = () => true) {
  live = read;
  liveSignedOut = read ? signedOut : null;
  if (read) headless = null;
}

async function renewHeadless(): Promise<string | null> {
  try {
    const tokens = await refreshSession();
    headless = tokens?.accessToken ?? null;
    return headless;
  } catch (e) {
    // Refused (expired, revoked, deleted): no session. Anything else (offline, phone locked) throws, so the ping is dropped.
    if (e instanceof ApiError && e.httpStatus >= 400 && e.httpStatus < 500) {
      headless = null;
      return null;
    }
    throw e;
  }
}

/** Null: there is no session (signed out), so nothing may be sent. Throws if it can't be told right now. */
export async function getSharingToken(): Promise<string | null> {
  if (live) {
    const token = live();
    if (token || liveSignedOut?.()) return token;
    // The app is still restoring its session (cold start): join that refresh instead of calling it signed out.
    return renewHeadless();
  }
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
