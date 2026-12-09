import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { HandymanJob } from "@/api/handymanJobs";
import { checkPermission, isSharingSupported, requestPermission } from "./nativeLocation";
import { declineSharing, getSharing, isSharing, startSharing, stopSharing, subscribeSharing } from "./sharing";
import type { PermissionOutcome } from "./types";

/** Why the customer isn't being shown where the handyman is. */
export type NotSharingReason = "denied" | "services_off" | "failed" | "unavailable";

export type TravelSharing =
  /** Web, or not on the way: nothing to say. */
  | { status: "none" }
  | { status: "sharing"; mode: "background" | "foreground" }
  | { status: "off"; reason: NotSharingReason; canAskAgain: boolean };

const ON_THE_WAY_STATUSES: readonly HandymanJob["status"][] = ["ACCEPTED", "QUOTED", "CONFIRMED"];
export const isTravelling = (job: Pick<HandymanJob, "status" | "visitStatus">) => job.visitStatus === "ON_THE_WAY" && ON_THE_WAY_STATUSES.includes(job.status);

function reasonOf(outcome: PermissionOutcome): { reason: NotSharingReason; canAskAgain: boolean } {
  if (outcome.kind === "denied") return { reason: "denied", canAskAgain: outcome.canAskAgain };
  if (outcome.kind === "services_off") return { reason: "services_off", canAskAgain: false };
  return { reason: "unavailable", canAskAgain: false };
}

/**
 * Location sharing for the handyman's job page. `setOff` runs the set-off with the location steps
 * around it: ask permission first, then (once the server took the set-off) start sharing, or tell the
 * customer they aren't. Sharing stops when the job is no longer on the way. Native only.
 */
export function useTravelSharing(id: string, job: Pick<HandymanJob, "status" | "visitStatus"> | undefined) {
  const shared = useSyncExternalStore(subscribeSharing, getSharing);
  const [off, setOff_] = useState<{ reason: NotSharingReason; canAskAgain: boolean }>();
  /** This page already decided what to do about sharing for the current trip: don't second-guess it. */
  const handled = useRef(false);
  const loaded = !!job;
  const travelling = !!job && isTravelling(job);
  const visit = job?.visitStatus;

  // Adjusted while rendering: what was said about one trip isn't carried into the next.
  if (loaded && !travelling && off) setOff_(undefined);

  // A trip that ends (arrived, given up, cancelled, closed) ends sharing; a new trip starts clean.
  useEffect(() => {
    if (travelling || !loaded) return;
    handled.current = false;
    if (isSharing(id)) void stopSharing(visit === "ARRIVED" ? "arrived" : "left");
  }, [travelling, loaded, id, visit]);

  const begin = useCallback(
    async (outcome: PermissionOutcome) => {
      if (outcome.kind === "granted") {
        if (await startSharing(id, outcome.mode)) {
          setOff_(undefined);
          return;
        }
        setOff_({ reason: "failed", canAskAgain: false });
      } else setOff_(reasonOf(outcome));
      await declineSharing(id);
    },
    [id],
  );

  // The page opened on a trip already under way (the app was closed meanwhile): carry on if allowed, without asking.
  useEffect(() => {
    if (!travelling || !isSharingSupported || handled.current || isSharing(id)) return;
    handled.current = true;
    let live = true;
    void checkPermission().then((outcome) => {
      if (!live) return;
      if (outcome.kind === "granted") void startSharing(id, outcome.mode);
      else setOff_(reasonOf(outcome));
    });
    return () => {
      live = false;
    };
  }, [travelling, id]);

  /** Runs `send` (the set-off) between asking and starting. A failed `send` leaves nothing started. */
  const setOff = useCallback(
    async (send: () => Promise<void>) => {
      if (!isSharingSupported) {
        // Web can't share a position: say so, so the customer sees "isn't sharing" rather than waiting.
        await send();
        await declineSharing(id);
        return;
      }
      handled.current = true;
      const outcome = await requestPermission();
      try {
        await send();
      } catch (e) {
        handled.current = false;
        throw e;
      }
      await begin(outcome);
    },
    [begin, id],
  );

  /** "Share my location": asks again, which may open the phone's settings. */
  const retry = useCallback(async () => {
    handled.current = true;
    const outcome = await requestPermission();
    if (outcome.kind === "granted") {
      setOff_(undefined);
      await startSharing(id, outcome.mode);
    } else setOff_(reasonOf(outcome));
  }, [id]);

  let state: TravelSharing = { status: "none" };
  if (isSharingSupported && travelling) {
    if (shared.jobId === id && shared.mode) state = { status: "sharing", mode: shared.mode };
    else if (off) state = { status: "off", ...off };
  }
  return { state, setOff, retry };
}
