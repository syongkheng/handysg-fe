import { api } from "./client";

/** Mirrors the backend's /auth and /address responses (backend/src/auth/Auth.service.ts). */
export type OtpPurpose = "VERIFY_EMAIL" | "LOGIN" | "DELETE_ACCOUNT" | "LINK_IDENTITY" | "SET_PASSWORD";

export interface OtpChallenge {
  challengeId: string;
  purpose: OtpPurpose;
  /** "t***@gmail.com" */
  sentTo: string;
  expiresInSeconds: number;
}

/** "REQUIRED": no date of birth on the account yet. "BLOCKED": locked because the holder is under 18. */
export type AgeStatus = "OK" | "REQUIRED" | "BLOCKED";

export interface ApiUser {
  id: string;
  type: "CUSTOMER" | "TECHNICIAN" | "ADMIN";
  username: string;
  email: string;
  emailVerified: boolean;
  status: "PENDING" | "ACTIVE" | "SUSPENDED";
  ageStatus: AgeStatus;
  /** False for an account that signs in only with Google or Apple. Absent from an older API: treated as true. */
  hasPassword?: boolean;
  createdAt: string;
}

export interface AuthTokens {
  accessToken: string;
  accessTokenExpiresIn: number;
  refreshToken: string;
  user: ApiUser;
}

/** A Singapore address. Floor and unit go together: required for a flat, optional for landed property. */
export interface SgAddress {
  postalCode: string;
  /** In capitals ("406 ANG MO KIO AVENUE 10"). */
  line1: string;
  /** Landed property, so floor and unit are optional. Older saved addresses may not have it. */
  landed?: boolean;
  line2?: string;
  floor?: string;
  unit?: string;
}

export interface AddressMatch {
  line1: string;
  building?: string;
}

export interface AddressLookup {
  postalCode: string;
  matches: AddressMatch[];
  /** False when the lookup service couldn't be reached. */
  available: boolean;
}

export interface RegisterInput {
  username: string;
  email: string;
  password: string;
  /** YYYY-MM-DD. The server refuses anyone under 18 ("under_age") and creates nothing. */
  dateOfBirth: string;
}

export interface SavedAddress extends SgAddress {
  id: string;
  label: string;
  isDefault: boolean;
}

export const authApi = {
  identify: (username: string) => api.post<{ exists: boolean }>("/auth/identify", { username }),
  login: (username: string, password: string) => api.post<OtpChallenge>("/auth/login", { username, password }),
  register: (input: RegisterInput) => api.post<OtpChallenge>("/auth/register", input),
  verifyOtp: (challengeId: string, code: string) => api.post<AuthTokens>("/auth/otp/verify", { challengeId, code }),
  resendOtp: (challengeId: string) => api.post<OtpChallenge>("/auth/otp/resend", { challengeId }),
  refresh: (refreshToken: string) => api.post<AuthTokens>("/auth/refresh", { refreshToken }),
  me: (token: string | null) => api.get<ApiUser>("/auth/me", { token }),
  logout: (refreshToken: string) => api.post<{ loggedOut: true }>("/auth/logout", { refreshToken }),
  /**
   * Emails a reset code, if the account can be reset. The answer is the same either way, and never
   * says where it went. Calling it again sends a new code and cancels the earlier ones.
   */
  forgotPassword: (username: string) => api.post<{ challengeId: string; expiresInSeconds: number }>("/auth/password/forgot", { username }),
  /** Checks the emailed code. A right one is used up and swapped for a reset token (one use, 10 minutes). */
  verifyResetCode: (challengeId: string, code: string) =>
    api.post<{ resetToken: string; expiresInSeconds: number }>("/auth/password/verify", { challengeId, code }),
  /** Sets the new password with the reset token and signs out every device. It doesn't log in. */
  resetPassword: (resetToken: string, newPassword: string) => api.post<{ reset: true }>("/auth/password/reset", { resetToken, newPassword }),
  /** `label` names the address ("Home", "Office"); the server defaults it to "Home". */
  addAddress: (address: SgAddress, token: string | null, label?: string) =>
    api.post<SavedAddress>("/address", label ? { address, label } : { address }, { token }),
  /** Replaces one of the user's addresses and its label. Jobs already posted keep their own copy. */
  updateAddress: (id: string, address: SgAddress, label: string, token: string | null) =>
    api.patch<SavedAddress>(`/address/${encodeURIComponent(id)}`, { address, label }, { token }),
  listAddresses: (token: string | null, signal?: AbortSignal) => api.get<SavedAddress[]>("/address", { token, signal }),
  /** Removes one of the user's addresses; returns the rest (default first, maybe none). If it was the default, the oldest left takes over. */
  deleteAddress: (id: string, token: string | null) => api.delete<SavedAddress[]>(`/address/${encodeURIComponent(id)}`, { token }),
  /** Makes this address the default; returns the updated list (default first). */
  setDefaultAddress: (id: string, token: string | null) => api.post<SavedAddress[]>(`/address/${encodeURIComponent(id)}/default`, undefined, { token }),
  lookupPostalCode: (postalCode: string, signal?: AbortSignal) =>
    api.get<AddressLookup>(`/address/lookup/${encodeURIComponent(postalCode)}`, { signal, timeoutMs: 6000 }),
};
