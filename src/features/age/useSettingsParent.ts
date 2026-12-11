import type { Href } from "expo-router";
import { useSession } from "@/auth/SessionProvider";
import { useT } from "@/i18n";

/**
 * Where the pages normally opened from Profile (legal pages, export, delete) lead back to. While
 * the account is shut for its age, there is no Profile: they were opened from the date of birth page.
 */
export function useSettingsParent(): { parent: string; fallbackHref: Href } {
  const session = useSession();
  const { t } = useT();
  if (session.status === "signedIn" && session.user.ageStatus !== "OK") {
    return { parent: session.user.ageStatus === "BLOCKED" ? t("account.accountLocked") : t("auth.dob"), fallbackHref: "/date-of-birth" };
  }
  return { parent: t("nav.profile"), fallbackHref: "/profile" };
}
