import { useSession } from "@/auth/SessionProvider";
import { AppText, Screen } from "@/components";
import { useT } from "@/i18n";
import { GuestTab } from "@/features/auth/GuestTab";
import { handymanAccess } from "@/features/handyman/access";
import { EarningsView } from "@/features/handyman/EarningsView";
import { useHandymanApplications } from "@/features/handyman/useHandymanApplications";
import { MembershipCard } from "@/features/membership/MembershipCard";
import { StatementsRow } from "@/features/statements/StatementsRow";
import { SupportRow } from "@/features/support/SupportRow";
import { WalletNote } from "@/features/handyman/WalletNote";

export default function WalletScreen() {
  const session = useSession();
  const { t } = useT();
  const applications = useHandymanApplications();
  if (session.status === "guest") return <GuestTab title={t("nav.wallet")} reason="see your wallet" />;

  // Handymen (approved, or with an expired approval and finished jobs) see their earnings; the
  // note stays for everyone else, and while we're still finding out who they are.
  const access = applications.status === "done" ? handymanAccess(applications.applications) : "none";
  const earns = access === "approved" || access === "lapsed";

  return (
    <Screen edges={["top", "left", "right"]}>
      <AppText variant="2xl" accessibilityRole="header">
        {t("nav.wallet")}
      </AppText>
      {earns ? <MembershipCard role="HANDYMAN" /> : null}
      {earns ? <EarningsView /> : <WalletNote />}
      {earns ? <StatementsRow side="HANDYMAN" /> : null}
      <SupportRow />
    </Screen>
  );
}
