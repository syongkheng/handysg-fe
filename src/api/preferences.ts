import { api } from "./client";

/** A postal district: its number (1 to 28), the area's name and the postal sectors in it. */
export interface District {
  district: number;
  area: string;
  sectors: string[];
}

export interface HandymanPreferences {
  /** Email me when an urgent job in my trades and districts opens. */
  onStandby: boolean;
  /** Chosen districts, sorted; none means all. They never hide jobs. */
  districts: number[];
  allDistricts: District[];
  /** At most one standby email in this many minutes. */
  alertEmailMinutes: number;
}

/** The handyman's standby and preferred districts. 403 "handyman_not_approved" without a profile in good standing. */
export const preferencesApi = {
  get: (token: string | null, signal?: AbortSignal) => api.get<HandymanPreferences>("/handyman/preferences", { token, signal }),
  /** Replaces both. */
  save: (input: Pick<HandymanPreferences, "onStandby" | "districts">, token: string | null) => api.put<HandymanPreferences>("/handyman/preferences", input, { token }),
};
