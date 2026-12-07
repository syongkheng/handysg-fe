import type { Fix, PermissionOutcome, SharingMode } from "./types";

/** Web: a handyman doesn't share a location from the browser; nothing here asks for or reads one. */
export const TRAVEL_TASK = "handysg-travel-location";
export const PING_INTERVAL_MS = 3000;
export const isSharingSupported = false;

export async function requestPermission(): Promise<PermissionOutcome> {
  return { kind: "unavailable" };
}
export const checkPermission = requestPermission;
export async function startUpdates(_mode: SharingMode, _onFixes: (fixes: Fix[]) => void): Promise<void> {}
export async function stopUpdates(): Promise<void> {}
export const toFix = (): never => {
  throw new Error("Not available on the web.");
};
