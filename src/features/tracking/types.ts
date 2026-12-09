/** How a handyman's phone shares: with the screen off too ("background"), or only while HandySG is open. */
export type SharingMode = "background" | "foreground";

/** One reading from the phone. Held in memory for the moment it is sent; never stored or logged. */
export interface Fix {
  lat: number;
  lng: number;
  accuracyM: number;
  /** Milliseconds since the epoch, the phone's clock. */
  timestamp: number;
}

export type PermissionOutcome =
  /** `mode` is "foreground" when "always" wasn't given. */
  | { kind: "granted"; mode: SharingMode }
  /** `canAskAgain` false: only the phone's settings can change it. */
  | { kind: "denied"; canAskAgain: boolean }
  | { kind: "services_off" }
  /** Web, or nothing to share with. */
  | { kind: "unavailable" };
