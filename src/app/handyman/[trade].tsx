import { useLocalSearchParams, useRouter } from "expo-router";
import { View } from "react-native";
import { useSession } from "@/auth/SessionProvider";
import { AppBar, AppText, Button, Card, Screen, StatusPill } from "@/components";
import { SignedInOnly } from "@/features/account/SignedInOnly";
import { Notice } from "@/features/auth/Notice";
import { APPLICATION_STATUS, SUSPENDED_STATUS } from "@/features/handyman/applicationStatus";
import { Detail } from "@/features/handyman/Detail";
import { ExpiryDetail } from "@/features/handyman/ExpiryDetail";
import { licenceOf, renewalOf } from "@/features/handyman/tradeLicences";
import { TradeIconChip } from "@/features/handyman/TradeIconChip";
import { useHandymanApplications } from "@/features/handyman/useHandymanApplications";
import { TRADES, type Trade } from "@/features/home/trades";
import { formatDate } from "@/features/jobs/jobFormat";
import { useT } from "@/i18n";
import { space } from "@/theme";

/**
 * One trade the customer is approved for, opened from its card on Profile as /handyman/plumber,
 * /handyman/electrician or /handyman/locksmith. Only customer accounts have approvals; a guest
 * (deep link) is asked to log in.
 */
export default function ApprovedTradeScreen() {
  const { trade: param } = useLocalSearchParams<{ trade: string }>();
  const { t } = useT();
  const trade = TRADES.find((tr) => tr.id.toLowerCase() === String(param).toLowerCase());
  const session = useSession();
  const router = useRouter();
  return (
    // dismissTo, not back: opened from a link there may be only Home underneath.
    <Screen header={<AppBar title={t("handyman.page.approval")} parent={t("nav.profile")} onBack={() => router.dismissTo("/profile")} />} gap={space[6]}>
      <SignedInOnly reason="see your handyman approval">
        {session.status === "signedIn" && session.user.type !== "CUSTOMER" ? (
          <Notice tone="info" title={t("handyman.page.customersOnly")}>
            {t("handyman.page.approvalCustomersOnly")}
          </Notice>
        ) : !trade ? (
          <NotFound />
        ) : (
          // Keyed by account, so nothing shown carries over to another one.
          <Approval key={session.status === "signedIn" ? session.user.publicId : ""} trade={trade} />
        )}
      </SignedInOnly>
    </Screen>
  );
}

function NotFound() {
  const { t } = useT();
  return <Notice title={t("handyman.page.approvalNotFound")}>{t("handyman.page.approvalNotFoundBody")}</Notice>;
}

function Approval({ trade }: { trade: Trade }) {
  const router = useRouter();
  const { t } = useT();
  const state = useHandymanApplications();
  if (state.status === "loading") return <AppText tone="textMuted">{t("handyman.page.loadingApproval")}</AppText>;
  if (state.status === "error") {
    return (
      <>
        <Notice title={t("handyman.page.cantLoadApproval")}>{state.message}</Notice>
        <Button label={t("common.tryAgain")} variant="secondary" onPress={state.reload} />
      </>
    );
  }

  // An approval whose licence has run out is still shown, saying so.
  // The licence itself, never its renewal row: a renewal is PENDING or REJECTED and never an approval.
  const licence = licenceOf(state.applications, trade.id);
  const a = licence && (licence.status === "APPROVED" || licence.status === "EXPIRED") ? licence : undefined;
  if (!a) return <NotFound />;
  const renewal = renewalOf(state.applications, trade.id);
  const rejectedRenewal = renewal?.status === "REJECTED" && renewal.canReapply && a.status === "APPROVED" ? renewal : undefined;
  const renewing = a.status === "APPROVED" && (a.renewalPending || renewal?.status === "PENDING");
  const renewHref = { pathname: "/handyman", params: { renew: trade.id.toLowerCase() } } as const;
  const status = a.suspended ? SUSPENDED_STATUS : APPLICATION_STATUS[a.status];
  return (
    <>
      <Card>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space[3] }}>
          <TradeIconChip trade={trade} />
          <View style={{ flex: 1, gap: space[1] }}>
            <AppText variant="md" weight={600} accessibilityRole="header">
              {trade.name}
            </AppText>
            <StatusPill label={status.label} tone={status.tone} icon={status.icon} />
          </View>
        </View>
        {a.reviewedAt ? <Detail label={t("handyman.page.dateApproved")} value={formatDate(a.reviewedAt)} /> : null}
        {a.licenceType === "NONE" ? (
          <AppText tone="textMuted">{t("handyman.noLicence")}</AppText>
        ) : a.licenceNo ? (
          <Detail label={t("handyman.licenceNo", { type: a.licenceType })} value={a.licenceNo} />
        ) : null}
        <ExpiryDetail application={a} />
        {renewing ? (
          <AppText weight={600}>
            {a.expiresOn ? t("handyman.renewalUnderUntil", { date: formatDate(a.expiresOn) }) : t("handyman.renewalUnder")}
          </AppText>
        ) : null}
      </Card>
      {a.canRenew && !renewing && !rejectedRenewal ? <Button label={t("handyman.renewLicence")} accessibilityLabel={t("handyman.renewYour", { trade: trade.name.toLowerCase() })} onPress={() => router.push(renewHref)} /> : null}
      {rejectedRenewal ? (
        <Card>
          <AppText weight={600}>{t("handyman.page.renewNotApproved")}</AppText>
          {rejectedRenewal.rejectReason ? <Detail label={t("handyman.reason")} value={rejectedRenewal.rejectReason} /> : null}
          <Button label={t("handyman.renewAgain")} variant="secondary" height="compact" onPress={() => router.push(renewHref)} />
        </Card>
      ) : null}
      {a.status === "EXPIRED" && a.canReapply ? <Button label={t("handyman.applyAgain")} onPress={() => router.push("/handyman")} /> : null}
    </>
  );
}
