import type { HandymanApplication } from "@/api/handyman";

/**
 * What someone's applications let them do. "lapsed": approved once but every approval has expired,
 * so they can't take jobs, yet still see theirs and finish, close or give them up. "suspended":
 * staff have shut the handyman side altogether.
 */
export type HandymanAccess = "approved" | "lapsed" | "suspended" | "none";

export function handymanAccess(applications: readonly HandymanApplication[]): HandymanAccess {
  if (applications.some((a) => a.suspended)) return "suspended";
  if (applications.some((a) => a.status === "APPROVED")) return "approved";
  return applications.some((a) => a.status === "EXPIRED") ? "lapsed" : "none";
}
