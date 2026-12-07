import { ApiError } from "@/api/ApiError";
import { handymanLocationApi, type LocationPing } from "@/api/location";
import { startUpdates, stopUpdates } from "./nativeLocation";
import { sharingStore } from "./sharingStore";
import { forgetSharingSession, getSharingToken } from "./trackingAuth";
import type { Fix, SharingMode } from "./types";

/**
 * Sends the handyman's position while a job is on the way. Rules, all from the API's contract:
 * one request in flight at a time (a reading that arrives meanwhile is dropped); nothing is queued, so a
 * reading that has grown old (offline, or the phone was busy) is dropped, never sent late; a 429 means
 * wait, with a longer wait each time; a 409 means the job is no longer on the way, so stop for good.
 * Positions live in memory only for the moment they are sent: never stored, never logged.
 */
export const MAX_FIX_AGE_MS = 20_000;
export const BACKOFF_START_MS = 10_000;
export const BACKOFF_MAX_MS = 60_000;

export type StopReason = "left" | "arrived" | "conflict" | "not_allowed" | "signed_out" | "task_error" | "manual";

export interface SharingSnapshot {
  jobId: string | null;
  mode: SharingMode | null;
}

const IDLE: SharingSnapshot = { jobId: null, mode: null };
let snapshot = IDLE;
let generation = 0;
let inFlight = false;
let backoffUntil = 0;
let backoffMs = 0;
const listeners = new Set<() => void>();

function publish(next: SharingSnapshot) {
  snapshot = next;
  listeners.forEach((l) => l());
}

export function subscribeSharing(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
export const getSharing = () => snapshot;

/** Starts sharing for this job. False if the phone wouldn't start (the caller says so; the set-off stands). */
export async function startSharing(jobId: string, mode: SharingMode): Promise<boolean> {
  const mine = ++generation;
  inFlight = false;
  backoffUntil = 0;
  backoffMs = 0;
  publish({ jobId, mode });
  try {
    await sharingStore.set(jobId);
    await startUpdates(mode, (fixes) => void handleFixes(fixes));
    return mine === generation;
  } catch {
    if (mine === generation) await stopSharing("task_error");
    return false;
  }
}

/** Stops sharing, whatever the reason. Safe to call at any time, also when nothing is shared. */
export async function stopSharing(_reason: StopReason): Promise<void> {
  generation++;
  inFlight = false;
  forgetSharingSession();
  publish(IDLE);
  // Each is tried even if the other fails: a stuck phone service must not keep the saved job.
  await Promise.allSettled([stopUpdates(), sharingStore.clear()]);
}

/** Only for a job that is being shared now. Used by the job page when the job leaves "on the way". */
export const isSharing = (jobId: string) => snapshot.jobId === jobId;

/** Tells the customer, once, that this handyman isn't sharing. Best effort: the set-off stands whatever happens. */
export async function declineSharing(jobId: string): Promise<void> {
  try {
    const token = await getSharingToken();
    if (token) await handymanLocationApi.send(jobId, { sharing: false }, token);
  } catch {
    // The customer then sees "waiting" or "lost" instead; nothing more to do.
  }
}

/** Newest reading wins; a batch from the system after a pause holds old ones, which are never sent. */
export async function handleFixes(fixes: Fix[]): Promise<void> {
  if (!fixes.length) return;
  if (!snapshot.jobId) {
    // The system started the app for a reading: resume only what was saved, and only if there is such a job.
    const saved = await sharingStore.get().catch(() => null);
    if (!saved) {
      await stopUpdates().catch(() => {});
      return;
    }
    publish({ jobId: saved, mode: "background" });
  }
  const jobId = snapshot.jobId!;
  const fix = fixes.reduce((a, b) => (b.timestamp > a.timestamp ? b : a));
  const now = Date.now();
  if (inFlight || now < backoffUntil || now - fix.timestamp > MAX_FIX_AGE_MS) return;

  const mine = generation;
  inFlight = true;
  try {
    const token = await getSharingToken();
    if (mine !== generation) return;
    if (!token) return void (await stopSharing("signed_out"));
    const ping: LocationPing = { sharing: true, lat: fix.lat, lng: fix.lng, accuracyM: fix.accuracyM, recordedAt: new Date(fix.timestamp).toISOString() };
    await handymanLocationApi.send(jobId, ping, token);
    backoffMs = 0;
  } catch (e) {
    if (mine !== generation) return;
    if (e instanceof ApiError) {
      if (e.httpStatus === 409) return void (await stopSharing("conflict"));
      if (e.httpStatus === 403 || e.httpStatus === 404) return void (await stopSharing("not_allowed"));
      if (e.httpStatus === 429 || e.httpStatus === 401) {
        // 401: the session couldn't be renewed just now (the phone may be locked). A refusal to renew signs the user out, which stops this.
        backoffMs = Math.min(backoffMs ? backoffMs * 2 : BACKOFF_START_MS, BACKOFF_MAX_MS);
        backoffUntil = Date.now() + backoffMs;
      }
    }
    // Offline, a timeout, a rejected reading: this one is dropped, the next is tried as normal.
  } finally {
    if (mine === generation) inFlight = false;
  }
}

/** For tests: back to a clean start. */
export function resetSharingForTests() {
  generation++;
  inFlight = false;
  backoffUntil = 0;
  backoffMs = 0;
  snapshot = IDLE;
  listeners.clear();
}
