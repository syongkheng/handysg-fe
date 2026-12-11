import type { LicenceStatus } from "@/api/handyman";
import type { IconName, PillTone } from "@/components";
import { inEnglish, t } from "@/i18n";

type StatusWords = { label: string; tone: PillTone; icon: IconName };

/** Each application status in words, with its pill's tone and icon. Used on Profile and /handyman. */
export const APPLICATION_STATUS: Record<LicenceStatus, StatusWords> = {
  PENDING: { get label() { return t("handyman.status.PENDING"); }, tone: "info", icon: "activity" },
  APPROVED: { get label() { return t("handyman.status.APPROVED"); }, tone: "success", icon: "checkCircle" },
  REJECTED: { get label() { return t("handyman.status.REJECTED"); }, tone: "danger", icon: "close" },
  EXPIRED: { get label() { return t("handyman.status.EXPIRED"); }, tone: "warning", icon: "alert" },
};

/** In place of an application's own status while staff have suspended the handyman profile. */
export const SUSPENDED_STATUS: StatusWords = { get label() { return t("handyman.status.SUSPENDED"); }, tone: "warning", icon: "lock" };

/** The same in English, for staff screens. */
export const applicationStatusEn = (status: LicenceStatus): StatusWords => inEnglish(() => ({ ...APPLICATION_STATUS[status] }));
export const suspendedStatusEn = (): StatusWords => inEnglish(() => ({ ...SUSPENDED_STATUS }));
