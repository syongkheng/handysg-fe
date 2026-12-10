import type { HandymanApplication } from "@/api/handyman";
import { AppText, Button, Card, StatusPill } from "@/components";
import { TRADES } from "@/features/home/trades";
import { formatPostedAt, tradeName } from "@/features/jobs/jobFormat";
import { APPLICATION_STATUS, SUSPENDED_STATUS } from "./applicationStatus";
import { Detail } from "./Detail";
import { ExpiryDetail } from "./ExpiryDetail";

/**
 * The user's application for one trade: its status in words, what they sent and, once rejected, why.
 * `onReapply` is offered when the server says they may apply again.
 */
export function ApplicationView({ application: a, onReapply }: { application: HandymanApplication; onReapply?: () => void }) {
  const status = a.suspended ? SUSPENDED_STATUS : APPLICATION_STATUS[a.status];
  const withArticle = TRADES.find((t) => t.id === a.trade)?.withArticle;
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
      {/* Secondary: the page may hold several. */}
      {a.canReapply && onReapply ? <Button label="Apply again" accessibilityLabel={`Apply again as ${withArticle}`} variant="secondary" height="compact" onPress={onReapply} /> : null}
    </Card>
  );
}
