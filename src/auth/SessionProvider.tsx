import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { router } from "expo-router";
import { ApiError } from "@/api/ApiError";
import { authApi, type AgeStatus, type ApiUser, type AuthTokens } from "@/api/auth";
import { setAgeGateListener, setSessionRecovery } from "@/api/client";
import { bookingDraft } from "@/features/booking/bookingDraft";
import { stopSharing } from "@/features/tracking/sharing";
import { bindLiveSession } from "@/features/tracking/trackingAuth";
import { refreshSession } from "./refreshSession";
import { tokenStore } from "./tokenStore";

export type UserType = "CUSTOMER" | "TECHNICIAN" | "ADMIN";

export interface SessionUser {
  publicId: string;
  username: string;
  type: UserType;
  /** Anything but "OK" shuts the app behind the date of birth page (see src/app/_layout.tsx). */
  ageStatus: AgeStatus;
  /** False for an account with no password (Google or Apple only). Unknown counts as true. */
  hasPassword?: boolean;
}

/**
 * Who is using the app. Guests can browse the home screen; anything that creates or shows
 * personal data (booking a job, uploading a licence, jobs, wallet, profile) needs a signed-in user.
 */
export type Session = { status: "guest" } | { status: "signedIn"; user: SessionUser };

interface SessionActions {
  /** After the email code is verified: keep the tokens and switch to signed in. */
  signIn: (tokens: AuthTokens) => Promise<void>;
  /** Swaps in new tokens for the same log-in (the server issues them when the password changes). */
  renewTokens: (tokens: AuthTokens) => Promise<void>;
  /** Ends this device's session on the server (best effort) and forgets the tokens. */
  signOut: () => Promise<void>;
  /** The current access token, for authenticated API calls. Null when signed out. */
  getAccessToken: () => string | null;
  /** Takes in a fresh copy of the signed-in user. Ignored if it is someone else's. */
  updateUser: (user: ApiUser) => void;
}

const GUEST: Session = { status: "guest" };
const SessionContext = createContext<Session>(GUEST);
const noop = async () => {};
const ActionsContext = createContext<SessionActions>({ signIn: noop, renewTokens: noop, signOut: noop, getAccessToken: () => null, updateUser: () => {} });

const toSessionUser = (u: ApiUser): SessionUser => ({ publicId: u.id, username: u.username, type: u.type, ageStatus: u.ageStatus, hasPassword: u.hasPassword });

/**
 * Holds the session. The refresh token is kept in secure storage (tokenStore); on launch it is
 * exchanged for a new access token, so the user stays signed in across restarts. The access
 * token lives only in memory. `initialSession` is for tests and skips the restore.
 */
export function SessionProvider({ children, initialSession }: { children: ReactNode; initialSession?: Session }) {
  const [session, setSession] = useState<Session>(initialSession ?? GUEST);
  const accessToken = useRef<string | null>(null);
  const userId = useRef<string | undefined>(undefined);
  useEffect(() => {
    userId.current = session.status === "signedIn" ? session.user.publicId : undefined;
  }, [session]);
  // True once the session is really over (signed out, refused, nothing saved); false while it is still being restored.
  const signedOut = useRef(!!initialSession);

  // Location pings use this session's token while the app is alive.
  useEffect(() => {
    bindLiveSession(() => accessToken.current, () => signedOut.current);
    return () => bindLiveSession(null);
  }, []);

  // Every access token issued during the current log-in (the first one plus each renewal). A late 401
  // is only retried if it was sent with one of these, never with a token from someone else's log-in.
  const ownTokens = useRef(new Set<string>());

  const apply = useCallback(async (tokens: AuthTokens, renewal = false) => {
    if (!renewal) ownTokens.current = new Set();
    ownTokens.current.add(tokens.accessToken);
    accessToken.current = tokens.accessToken;
    signedOut.current = false;
    bookingDraft.reopen(tokens.user.id);
    await tokenStore.set(tokens.refreshToken);
    setSession({ status: "signedIn", user: toSessionUser(tokens.user) });
  }, []);

  // Restore a previous session on launch. Any failure (expired, revoked, offline) leaves a guest.
  useEffect(() => {
    if (initialSession) return;
    let cancelled = false;
    (async () => {
      try {
        const tokens = await refreshSession();
        if (!tokens) {
          signedOut.current = true;
          return;
        }
        if (!cancelled) await apply(tokens);
      } catch (err) {
        // An expired or revoked token can't be used again; a network failure just means "guest for now"
        // (and a location being shared keeps going: the session isn't over, only not restored yet).
        if (err instanceof ApiError && err.httpStatus >= 400 && err.httpStatus < 500) signedOut.current = true;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialSession, apply]);

  // Asks to log in again after a session expires. Pushed a tick after the app has re-rendered as a
  // guest: from the date of birth page, log-in is only reachable then, and the redirect off that
  // page (src/app/_layout.tsx) would otherwise replace it.
  const [expiries, setExpiries] = useState(0);
  useEffect(() => {
    if (!expiries) return;
    const timer = setTimeout(() => router.push({ pathname: "/login", params: { reason: "continue", expired: "1" } }), 0);
    return () => clearTimeout(timer);
  }, [expiries]);

  // Renewing an expired access token (registered with the API client, which calls it on a 401).
  // Calls that expire together share one renewal: the server rotates the refresh token, so a second
  // concurrent refresh with the old one would be refused.
  const renewing = useRef<Promise<string | null> | null>(null);
  useEffect(() => {
    if (initialSession) return; // tests drive the session themselves
    const expire = async () => {
      const who = userId.current;
      // No draft stays on the device after a forced log-out; closing first stops a pending save.
      if (who) bookingDraft.close(who);
      accessToken.current = null;
      signedOut.current = true;
      ownTokens.current = new Set();
      setSession(GUEST);
      if (who) await bookingDraft.clearAll(who);
      void stopSharing("signed_out");
      await tokenStore.clear().catch(() => {});
      setExpiries((n) => n + 1);
    };
    setSessionRecovery(async (rejected) => {
      // Already signed out (e.g. a late 401 after the session expired): log-in is already open.
      if (!accessToken.current) return null;
      // Another call already renewed it: use the new token, but only for a call from this same log-in.
      if (accessToken.current !== rejected) return ownTokens.current.has(rejected) ? accessToken.current : null;
      renewing.current ??= (async () => {
        try {
          const tokens = await refreshSession();
          if (!tokens) {
            await expire();
            return null;
          }
          await apply(tokens, true);
          return tokens.accessToken;
        } catch (err) {
          // Refused (expired, revoked, account deleted or suspended): sign out and ask to log in.
          // Offline or a server error: stay signed in; the call shows its own error, try again later.
          if (err instanceof ApiError && err.httpStatus >= 400 && err.httpStatus < 500) await expire();
          return null;
        } finally {
          renewing.current = null;
        }
      })();
      return renewing.current;
    });
    return () => setSessionRecovery(null);
  }, [initialSession, apply]);

  // A call turned down for the account's age: the open session is out of date, so shut the app.
  useEffect(() => {
    setAgeGateListener((token, code) => {
      // Only for a call from this log-in, never a late answer to someone else's.
      if (!ownTokens.current.has(token)) return;
      const ageStatus = code === "under_age" ? "BLOCKED" : "REQUIRED";
      setSession((s) => (s.status === "signedIn" && s.user.ageStatus !== ageStatus ? { status: "signedIn", user: { ...s.user, ageStatus } } : s));
    });
    return () => setAgeGateListener(null);
  }, []);

  const updateUser = useCallback((user: ApiUser) => {
    setSession((s) => (s.status === "signedIn" && s.user.publicId === user.id ? { status: "signedIn", user: toSessionUser(user) } : s));
  }, []);

  const signOut = useCallback(async () => {
    // The unfinished booking is the signed-in person's: it doesn't stay for the next one. Closing first
    // stops a save still waiting on the booking screen; the clearing comes after the session has ended.
    const who = userId.current;
    if (who) bookingDraft.close(who);
    const saved = await tokenStore.get().catch(() => null);
    accessToken.current = null;
    signedOut.current = true;
    ownTokens.current = new Set();
    setSession(GUEST);
    if (who) await bookingDraft.clearAll(who);
    void stopSharing("signed_out");
    await tokenStore.clear().catch(() => {});
    if (saved) await authApi.logout(saved).catch(() => {});
  }, []);

  const actions = useMemo<SessionActions>(
    () => ({ signIn: (tokens) => apply(tokens), renewTokens: (tokens) => apply(tokens, true), signOut, getAccessToken: () => accessToken.current, updateUser }),
    [apply, signOut, updateUser],
  );

  return (
    <ActionsContext.Provider value={actions}>
      <SessionContext.Provider value={session}>{children}</SessionContext.Provider>
    </ActionsContext.Provider>
  );
}

export function useSession(): Session {
  return useContext(SessionContext);
}

export function useSessionActions(): SessionActions {
  return useContext(ActionsContext);
}
