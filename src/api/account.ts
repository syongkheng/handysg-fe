import { api } from "./client";
import type { ApiUser, AuthTokens, OtpChallenge } from "./auth";

/** "STORED": exactly as HandySG stores it (encrypted fields stay encrypted). "READABLE": encrypted fields decrypted. */
export type ExportFormat = "STORED" | "READABLE";

export interface ExportAccepted {
  requestId: string;
  format: ExportFormat;
  /** "t***@gmail.com" */
  sentTo: string;
}

/** The signed-in user's own data rights (backend/src/account). Every call needs the access token. */
export const accountApi = {
  /**
   * For accounts made before dates of birth were asked for (YYYY-MM-DD). Accepted once (409 after).
   * Under 18 the account is locked: the answer's ageStatus is then "BLOCKED".
   */
  giveDateOfBirth: (dateOfBirth: string, token: string | null) => api.post<ApiUser>("/account/date-of-birth", { dateOfBirth }, { token }),
  /** Signs out every other device; the answer's tokens replace this device's. */
  changePassword: (currentPassword: string, newPassword: string, token: string | null) =>
    api.post<AuthTokens>("/account/password", { currentPassword, newPassword }, { token }),
  requestExport: (format: ExportFormat, token: string | null) => api.post<ExportAccepted>("/account/export", { format }, { token }),
  startDeletion: (password: string, token: string | null) => api.post<OtpChallenge>("/account/delete/start", { password }, { token }),
  confirmDeletion: (challengeId: string, code: string, token: string | null) =>
    api.post<{ deleted: true }>("/account/delete/confirm", { challengeId, code }, { token }),
};
