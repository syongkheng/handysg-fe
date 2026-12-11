import { View } from "react-native";
import type { HandymanApplication } from "@/api/handyman";
import { AppText, Button, Card, StatusPill } from "@/components";
import { TRADES } from "@/features/home/trades";
import { formatDate, formatPostedAt, tradeName } from "@/features/jobs/jobFormat";
import { useT } from "@/i18n";
import { space } from "@/theme";
import { APPLICATION_STATUS, SUSPENDED_STATUS } from "./applicationStatus";
import { Detail } from "./Detail";
import { ExpiryDetail } from "./ExpiryDetail";

/**
 * The user's application for one trade: its status in words, what they sent and, once rejected, why.
 * `renewal` is the second row a renewal makes for the trade, shown inside the same card.
 * `onReapply` is offered when the server says they may apply again; `onRenew` when they may renew the
 * licence (`canRenew`) or send a rejected renewal again.
 */
export function ApplicationView({
  application: a,
  renewal,
  onReapply,
  onRenew,
}: {
  application: HandymanApplication;
  renewal?: HandymanApplication;
  onReapply?: () => void;
  onRenew?: () => void;
}) {
  const { t, tn } = useT();
  const status = a.suspended ? SUSPENDED_STATUS : APPLICATION_STATUS[a.status];
  const withArticle = TRADES.find((t) => t.id === a.trade)?.withArticle;
  const trade = tradeName(a.trade).toLowerCase();
  // An expired licence is applied for again, never renewed: its rejected renewal is only read.
  const renewAgain = renewal?.status === "REJECTED" && renewal.canReapply === true && a.status !== "EXPIRED";
  return (
    <Card>
      <StatusPill label={status.label} tone={status.tone} icon={status.icon} />
      {a.status === "PENDING" ? <AppText>{t("handyman.willReview")}</AppText> : null}
      {a.status === "PENDING" && a.expectedReviewDays ? <AppText tone="textMuted">{tn("handyman.aims", a.expectedReviewDays)}</AppText> : null}
      <Detail label={t("handyman.trade")} value={tradeName(a.trade)} />
      {a.realName ? <Detail label={t("handyman.fullName")} value={a.realName} /> : null}
      {a.licenceType !== "NONE" && a.licenceNo ? <Detail label={t("handyman.licenceNo", { type: a.licenceType })} value={a.licenceNo} /> : null}
      <Detail label={t("handyman.dateApplied")} value={formatPostedAt(a.createdAt)} />
      <ExpiryDetail application={a} />
      {a.status === "REJECTED" && a.rejectReason ? <Detail label={t("handyman.reason")} value={a.rejectReason} /> : null}
      {renewal ? <RenewalSection renewal={renewal} licence={a} onRenew={renewAgain ? onRenew : undefined} /> : a.renewalPending && a.status !== "EXPIRED" ? <AppText weight={600}>{t("handyman.renewalUnder")}</AppText> : null}
      {/* Secondary: the page may hold several. */}
      {a.canReapply && onReapply ? <Button label={t("handyman.applyAgain")} accessibilityLabel={t("handyman.applyAgainAs", { trade: withArticle ?? "" })} variant="secondary" height="compact" onPress={onReapply} /> : null}
      {a.canRenew && !a.renewalPending && !renewAgain && onRenew ? <Button label={t("handyman.renewLicence")} accessibilityLabel={t("handyman.renewYour", { trade })} height="compact" onPress={onRenew} /> : null}
    </Card>
  );
}

/** The renewal of a licence, under its own heading in the licence's card. */
function RenewalSection({ renewal: r, licence, onRenew }: { renewal: HandymanApplication; licence: HandymanApplication; onRenew?: () => void }) {
  const { t } = useT();
  const status = APPLICATION_STATUS[r.status];
  const trade = tradeName(r.trade).toLowerCase();
  return (
    <View style={{ gap: space[2] }}>
      <AppText weight={600} accessibilityRole="header">
        {t("handyman.renewal")}
      </AppText>
      <StatusPill label={status.label} tone={status.tone} icon={status.icon} />
      {/* An expired licence says it once already, in its expiry note. */}
      {r.status === "PENDING" && licence.status !== "EXPIRED" ? (
        <AppText>
          {licence.expiresOn
            ? t("handyman.renewalUnderUntil", { date: formatDate(licence.expiresOn) })
            : t("handyman.renewalUnderDot")}
        </AppText>
      ) : null}
      <Detail label={t("handyman.dateSent")} value={formatPostedAt(r.createdAt)} />
      {r.status === "REJECTED" && r.rejectReason ? <Detail label={t("handyman.reason")} value={r.rejectReason} /> : null}
      {r.status === "REJECTED" && onRenew ? <Button label={t("handyman.renewAgain")} accessibilityLabel={t("handyman.renewYourAgain", { trade })} variant="secondary" height="compact" onPress={onRenew} /> : null}
    </View>
  );
}
