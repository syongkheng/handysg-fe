import type { HandymanApplication } from "@/api/handyman";
import { licenceRows } from "./tradeLicences";

/**
 * What someone's applications let them do. "lapsed": approved once but every approval has expired,
 * so they can't take jobs, yet still see theirs and finish, close or give them up. "suspended":
 * staff have shut the handyman side altogether.
 */
export type HandymanAccess = "approved" | "lapsed" | "suspended" | "none";

export function handymanAccess(applications: readonly HandymanApplication[]): HandymanAccess {
  if (applications.some((a) => a.suspended)) return "suspended";
  // A renewal row (PENDING or REJECTED) never changes what the licence itself allows.
  const licences = licenceRows(applications);
  if (licences.some((a) => a.status === "APPROVED")) return "approved";
  return licences.some((a) => a.status === "EXPIRED") ? "lapsed" : "none";
}
