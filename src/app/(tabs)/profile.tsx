import { View } from "react-native";
import { useSession, useSessionActions } from "@/auth/SessionProvider";
import { AppText, Button, Screen } from "@/components";
import { useAddresses } from "@/features/address/useAddresses";
import { StatementsRow } from "@/features/statements/StatementsRow";
import { SupportRow } from "@/features/support/SupportRow";
import { useFavourites } from "@/features/favourites/useFavourites";
import { GuestTab } from "@/features/auth/GuestTab";
import { handymanAccess } from "@/features/handyman/access";
import { HandymanProfileRows } from "@/features/handyman/HandymanProfileRows";
import { HandymanStatsCard } from "@/features/handyman/HandymanStatsCard";
import { useHandymanApplications } from "@/features/handyman/useHandymanApplications";
import { MembershipCard } from "@/features/membership/MembershipCard";
import { AppearancePicker } from "@/features/settings/AppearancePicker";
import { AppVersion } from "@/features/settings/AppVersion";
import { LinkRow } from "@/features/settings/LinkRow";
import { SettingsGroup } from "@/features/settings/SettingsGroup";
import { languageRowValue } from "@/features/settings/languages";
import { anyProvider, useProviders } from "@/features/social/providers";
import { useT } from "@/i18n";
import { space } from "@/theme";

/** Settings and legal pages, for guests and signed-in users alike, grouped into sections. */
function Settings() {
  const { t, locale } = useT();
  return (
    <>
      <SettingsGroup title={t("settings.appearanceAndLanguage")}>
        <View style={{ padding: space[4], gap: space[3] }}>
          <AppText variant="md">{t("settings.theme")}</AppText>
          <AppearancePicker />
        </View>
        <LinkRow label={t("settings.language")} value={languageRowValue(locale)} href="/language" />
      </SettingsGroup>
      <SettingsGroup title={t("settings.support")}>
        <LinkRow label={t("settings.help")} href="/help" />
      </SettingsGroup>
      <SettingsGroup title={t("settings.privacy")}>
        <LinkRow label={t("settings.terms")} href="/terms" />
        <LinkRow label={t("settings.privacyPolicy")} href="/privacy" />
        <LinkRow label={t("settings.dataUsage")} href="/data-usage" />
      </SettingsGroup>
    </>
  );
}

export default function ProfileScreen() {
  const { t } = useT();
  const session = useSession();
  const { signOut } = useSessionActions();
  const addresses = useAddresses();
  const addressCount = addresses.status === "done" ? (addresses.addresses.length === 0 ? t("settings.noneYet") : t("settings.addressesSaved", { count: addresses.addresses.length })) : undefined;
  // Favourites exist only when the server has them on (a 404, an error or an older server means no row).
  const favourites = useFavourites({ quiet: true });
  const providers = useProviders();
  // Only where there is something to manage: sign-in with Google or Apple is on, or this account has no password.
  const showSignInMethods = anyProvider(providers) || (session.status === "signedIn" && session.user.hasPassword === false);
  const favouritesOn = favourites.status === "done" && favourites.items !== null;
  const applications = useHandymanApplications();
  const access = applications.status === "done" ? handymanAccess(applications.applications) : "none";
  if (session.status === "guest") {
    // The version is pinned to the bottom of the screen (7 quick taps open the hidden Diagnostics page).
    return (
      <GuestTab title={t("nav.profile")} reason="manage your account and addresses" footer={<AppVersion />}>
        <HandymanProfileRows />
        <Settings />
      </GuestTab>
    );
  }

  return (
    <Screen edges={["top", "left", "right"]} footer={<AppVersion />}>
      <AppText variant="2xl" accessibilityRole="header">
        {t("nav.profile")}
      </AppText>
      <AppText tone="textMuted">{session.user.username}</AppText>
      <MembershipCard role="CUSTOMER" />
      <HandymanProfileRows />
      {access === "approved" || access === "lapsed" ? <HandymanStatsCard /> : null}
      <Settings />
      <SettingsGroup title={t("settings.addresses")}>
        <LinkRow label={t("settings.yourAddresses")} value={addressCount} href="/addresses" />
      </SettingsGroup>
      {favouritesOn ? (
        <SettingsGroup title={t("favs.title")}>
          <LinkRow label={t("favs.rowLabel")} href="/favourites" />
        </SettingsGroup>
      ) : null}
      <StatementsRow side="CUSTOMER" />
      <SupportRow />
      <SettingsGroup title={t("settings.security")}>
        <LinkRow label={t("settings.changePassword")} href="/account/password" />
        {showSignInMethods ? <LinkRow label={t("social.methods.bar")} href="/account/sign-in-methods" /> : null}
      </SettingsGroup>
      <SettingsGroup title={t("settings.yourData")}>
        <LinkRow label={t("settings.exportData")} href="/account/export" />
        <LinkRow label={t("settings.deleteAccount")} href="/account/delete" tone="danger" />
      </SettingsGroup>
      <Button label={t("common.logOut")} variant="secondary" onPress={signOut} />
    </Screen>
  );
}
