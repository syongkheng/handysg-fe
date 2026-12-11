import { ApiError } from "./ApiError";
import { api } from "./client";
import type { TradeId } from "@/features/home/trades";

/** One saved handyman, as the customer sees them (backend/src/favourite). No full name, licence number or history. */
export interface Favourite {
  /** The favourite's own id (what booking again sends), not the handyman's. */
  id: string;
  username: string;
  /** The trades they hold a usable licence for. */
  trades: TradeId[];
  /** To one decimal; null while there are no ratings. */
  ratingAvg: number | null;
  ratingCount: number;
}

/** Any 404 on the list means favourites are off (404 "favourites_disabled") or the server is older: nothing to show. */
const whenOff = (e: unknown): null => {
  if (e instanceof ApiError && e.httpStatus === 404) return null;
  throw e;
};

/** The customer's favourite handymen (flag `job.favourites_enabled`). Every call needs the access token. */
export const favouritesApi = {
  /** Null when the server has favourites off (or is older). Handymen who can't work now are left out, with no reason. */
  list: (token: string | null, signal?: AbortSignal) => api.get<Favourite[]>("/favourites", { token, signal }).catch(whenOff),
  /** Saves the handyman of one of my completed jobs (201, or 200 with the same record when already saved). 404 when that handyman can't be saved now: say nothing more. 409 "too_many_favourites". */
  save: (jobId: string, token: string | null) => api.post<Favourite>("/favourites", { jobId }, { token }),
  /** Removing again is fine (200); an unknown id is 404. */
  remove: (id: string, token: string | null) => api.delete<unknown>(`/favourites/${encodeURIComponent(id)}`, { token }),
};
