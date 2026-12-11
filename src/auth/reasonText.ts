import { t } from "@/i18n";

/** The words after "Log in to …" in the current language. `reason` is one of the English strings in loginReasons.ts. */
export function reasonText(reason: string): string {
  switch (reason) {
    case "book a plumber": return t("auth.reason.bookPlumber");
    case "book an electrician": return t("auth.reason.bookElectrician");
    case "book a locksmith": return t("auth.reason.bookLocksmith");
    case "see your notifications": return t("auth.reason.notifications");
    case "save your service address": return t("auth.reason.saveAddress");
    case "see your jobs": return t("auth.reason.jobs");
    case "see your jobs, quotes and handyman updates": return t("auth.reason.jobsUpdates");
    case "see your jobs and quotes": return t("auth.reason.jobsQuotes");
    case "see open jobs": return t("auth.reason.openJobs");
    case "see your wallet": return t("auth.reason.wallet");
    case "manage your account and addresses": return t("auth.reason.account");
    case "manage your addresses": return t("auth.reason.addresses");
    case "see your favourites": return t("auth.reason.favourites");
    case "change your password": return t("auth.reason.password");
    case "book a job": return t("auth.reason.bookJob");
    case "apply to be a handyman": return t("auth.reason.apply");
    case "see your handyman approval": return t("auth.reason.approval");
    case "review handyman applications": return t("auth.reason.review");
    case "manage your account data": return t("auth.reason.accountData");
    case "continue": return t("auth.reason.continue");
    default: return reason;
  }
}
