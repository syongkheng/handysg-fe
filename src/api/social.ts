import { api } from "./client";
import type { AuthTokens, OtpChallenge } from "./auth";

/** Mirrors backend/src/auth/social and backend/docs/flows/social-signin.md. */
export type SocialProvider = "google" | "apple";

export interface Providers {
  google: boolean;
  apple: boolean;
}

/** What Google or Apple handed the app, with the nonce it was asked for. Never logged, never stored. */
export interface SocialToken {
  provider: SocialProvider;
  idToken: string;
  nonce: string;
}

/** Answers of the sign-in steps; the app acts on `status`. */
export type SocialResult =
  | ({ status: "signed_in" } & AuthTokens)
  | ({ status: "verify_email" } & OtpChallenge)
  | { status: "needs_signup"; signupToken: string; expiresInSeconds: number; emailRequired: boolean };

export interface Identity {
  id: string;
  provider: SocialProvider;
  linkedAt: string;
}

export interface SignUpInput {
  signupToken: string;
  username: string;
  /** YYYY-MM-DD. Under 18: 403 under_age and nothing is stored. */
  dateOfBirth: string;
  acceptTerms: true;
  /** Only when the sign-up answer said emailRequired. */
  email?: string;
}

/** A fresh proof for a sensitive step: a social sign-in done just now, or an emailed code. */
export type Proof = ({ kind: "social" } & SocialToken) | { kind: "code"; challengeId: string; code: string };

const proofBody = (p: Proof) => (p.kind === "social" ? { provider: p.provider, idToken: p.idToken, nonce: p.nonce } : { challengeId: p.challengeId, code: p.code });

export const socialApi = {
  /** Never fails on the server (404 does not happen); a network failure is the caller's to treat as "none". */
  providers: (signal?: AbortSignal) => api.get<Providers>("/auth/providers", { signal, timeoutMs: 6000 }),
  nonce: () => api.get<{ nonce: string; expiresInSeconds: number }>("/auth/social/nonce"),
  login: (t: SocialToken) => api.post<SocialResult>("/auth/social/login", t),
  register: (input: SignUpInput) => api.post<SocialResult>("/auth/social/register", input),
  /** Always answers { challengeId, expiresInSeconds }, whether or not there is an account to link. */
  linkStart: (signupToken: string) => api.post<{ challengeId: string; expiresInSeconds: number }>("/auth/social/link/start", { signupToken }),
  linkConfirm: (signupToken: string, challengeId: string, code: string) =>
    api.post<SocialResult>("/auth/social/link/confirm", { signupToken, challengeId, code }),

  identities: (token: string | null) => api.get<{ identities: Identity[] }>("/account/identities", { token }),
  /** With a password (accounts that have one) or an emailed LINK_IDENTITY code. Answers the new list. */
  link: (t: SocialToken, proof: { password: string } | { challengeId: string; code: string }, token: string | null) =>
    api.post<{ identities: Identity[] }>("/account/identities", { ...t, ...proof }, { token }),
  /** Refused with 409 last_sign_in_method when nothing else is left. Signs every device out; answers new tokens for this one. */
  unlink: (id: string, token: string | null) => api.delete<{ identities: Identity[] } & AuthTokens>(`/account/identities/${encodeURIComponent(id)}`, { token }),
  proofCode: (purpose: "LINK_IDENTITY" | "SET_PASSWORD", token: string | null) => api.post<OtpChallenge>("/account/proof/code", { purpose }, { token }),
  /** A first password for an account with none. Signs out other devices; answers new tokens for this one. */
  setPassword: (newPassword: string, proof: Proof, token: string | null) =>
    api.post<AuthTokens>("/account/password/set", { newPassword, ...proofBody(proof) }, { token }),
  /** Deletion step 1 for an account with no password: a fresh social sign-in (or nothing while social is off: the emailed code is the proof). */
  startDeletionSocial: (t: SocialToken | undefined, token: string | null) => api.post<OtpChallenge>("/account/delete/start", t ?? {}, { token }),
};
