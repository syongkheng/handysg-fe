import type { LicenceStatus } from "@/api/handyman";
import type { IconName, PillTone } from "@/components";

/** Each application status in words, with its pill's tone and icon. Used on Profile and /handyman. */
export const APPLICATION_STATUS: Record<LicenceStatus, { label: string; tone: PillTone; icon: IconName }> = {
  PENDING: { label: "Pending review", tone: "info", icon: "activity" },
  APPROVED: { label: "Approved", tone: "success", icon: "checkCircle" },
  REJECTED: { label: "Rejected", tone: "danger", icon: "close" },
  EXPIRED: { label: "Expired", tone: "warning", icon: "alert" },
};

/** In place of an application's own status while staff have suspended the handyman profile. */
export const SUSPENDED_STATUS: { label: string; tone: PillTone; icon: IconName } = { label: "Suspended", tone: "warning", icon: "lock" };
