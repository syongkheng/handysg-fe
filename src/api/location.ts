import { api } from "./client";

/** What a handyman's phone sends while on the way: a position, or that it isn't sharing one. */
export type LocationPing = { sharing: false } | { sharing: true; lat: number; lng: number; accuracyM: number; recordedAt: string };

export type TravelLocationState = "LIVE" | "STALE" | "LOST" | "NOT_SHARING" | "NONE";

/** What the customer may see. Coordinates only with LIVE and STALE. LOST without `ageSeconds`: nothing received yet. */
export interface TravelLocation {
  state: TravelLocationState;
  lat?: number;
  lng?: number;
  accuracyM?: number;
  recordedAt?: string;
  ageSeconds?: number;
}

const jobPath = (id: string) => `/jobs/${encodeURIComponent(id)}/location`;

/**
 * The handyman's side: `{ accepted: false }` means the server ignored the ping (too soon, or not newer): carry on.
 * 409 "job_state_changed": the job is no longer on the way, so stop. 429: slow down. 403 "handyman_not_approved".
 */
export const handymanLocationApi = {
  send: (id: string, ping: LocationPing, token: string | null) =>
    api.put<{ accepted: boolean }>(`/handyman/jobs/${encodeURIComponent(id)}/location`, ping, { token }),
};

/** The customer's side: where their handyman is, while the job is on the way. 429 when asked too often. */
export const jobLocationApi = {
  get: (id: string, token: string | null, signal?: AbortSignal) => api.get<TravelLocation>(jobPath(id), { token, signal }),
};
