import { View } from "react-native";
import type { HandymanApplication } from "@/api/handyman";
import { AppText, Button, Card, StatusPill } from "@/components";
import { TRADES } from "@/features/home/trades.en";
import { formatDate, formatPostedAt, tradeName } from "@/features/jobs/jobFormat.en";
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
  const status = a.suspended ? SUSPENDED_STATUS : APPLICATION_STATUS[a.status];
  const withArticle = TRADES.find((t) => t.id === a.trade)?.withArticle;
  const trade = tradeName(a.trade).toLowerCase();
  // An expired licence is applied for again, never renewed: its rejected renewal is only read.
  const renewAgain = renewal?.status === "REJECTED" && renewal.canReapply === true && a.status !== "EXPIRED";
  return (
    <Card>
      <StatusPill label={status.label} tone={status.tone} icon={status.icon} />
      {a.status === "PENDING" ? <AppText>HandySG will review your application.</AppText> : null}
      {a.status === "PENDING" && a.expectedReviewDays ? <AppText tone="textMuted">{`HandySG aims to review applications within ${a.expectedReviewDays} working ${a.expectedReviewDays === 1 ? "day" : "days"}.`}</AppText> : null}
      <Detail label="Trade" value={tradeName(a.trade)} />
      {a.realName ? <Detail label="Full name" value={a.realName} /> : null}
      {a.licenceType !== "NONE" && a.licenceNo ? <Detail label={`${a.licenceType} licence number`} value={a.licenceNo} /> : null}
      <Detail label="Date applied" value={formatPostedAt(a.createdAt)} />
      <ExpiryDetail application={a} />
      {a.status === "REJECTED" && a.rejectReason ? <Detail label="Reason" value={a.rejectReason} /> : null}
      {renewal ? <RenewalSection renewal={renewal} licence={a} onRenew={renewAgain ? onRenew : undefined} /> : a.renewalPending && a.status !== "EXPIRED" ? <AppText weight={600}>Renewal under review</AppText> : null}
      {/* Secondary: the page may hold several. */}
      {a.canReapply && onReapply ? <Button label="Apply again" accessibilityLabel={`Apply again as ${withArticle}`} variant="secondary" height="compact" onPress={onReapply} /> : null}
      {a.canRenew && !a.renewalPending && !renewAgain && onRenew ? <Button label="Renew licence" accessibilityLabel={`Renew your ${trade} licence`} height="compact" onPress={onRenew} /> : null}
    </Card>
  );
}

/** The renewal of a licence, under its own heading in the licence's card. */
function RenewalSection({ renewal: r, licence, onRenew }: { renewal: HandymanApplication; licence: HandymanApplication; onRenew?: () => void }) {
  const status = APPLICATION_STATUS[r.status];
  const trade = tradeName(r.trade).toLowerCase();
  return (
    <View style={{ gap: space[2] }}>
      <AppText weight={600} accessibilityRole="header">
        Renewal
      </AppText>
      <StatusPill label={status.label} tone={status.tone} icon={status.icon} />
      {/* An expired licence says it once already, in its expiry note. */}
      {r.status === "PENDING" && licence.status !== "EXPIRED" ? (
        <AppText>
          {licence.expiresOn
            ? `Renewal under review. Your current licence keeps working until ${formatDate(licence.expiresOn)}.`
            : "Renewal under review."}
        </AppText>
      ) : null}
      <Detail label="Date sent" value={formatPostedAt(r.createdAt)} />
      {r.status === "REJECTED" && r.rejectReason ? <Detail label="Reason" value={r.rejectReason} /> : null}
      {r.status === "REJECTED" && onRenew ? <Button label="Renew again" accessibilityLabel={`Renew your ${trade} licence again`} variant="secondary" height="compact" onPress={onRenew} /> : null}
    </View>
  );
}
