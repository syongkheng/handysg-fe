import { View } from "react-native";
import type { Quote } from "@/api/jobs";
import { AppText } from "@/components";
import { FactRow } from "./FactRow";
import { formatFee } from "./jobFormat";
import { radius, space, useTheme } from "@/theme";

const STATUS_LABEL: Record<Quote["status"], string> = {
  PENDING: "Not answered yet",
  APPROVED: "Approved",
  DECLINED: "Declined",
  SUPERSEDED: "Replaced",
  WITHDRAWN: "Withdrawn",
};

/** Design system "Quote card": a primary border, the line items, the total and how payment works. */
export function QuoteCard({ quote, paymentNote, previousCents }: { quote: Quote; paymentNote: string; /** A revised quote: the total it replaces. */ previousCents?: number | null }) {
  const { color } = useTheme();
  return (
    <View style={{ backgroundColor: color.surface, borderWidth: 2, borderColor: color.primary, borderRadius: radius.lg, padding: space[4], gap: space[3] }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: space[2] }}>
        <AppText overline tone="textMuted">
          Quote
        </AppText>
        <AppText variant="xs" weight={600} tone="textMuted">
          {STATUS_LABEL[quote.status]}
        </AppText>
      </View>
      {previousCents != null ? (
        <AppText weight={600}>{`Was ${formatFee(previousCents)}, now ${formatFee(quote.totalCents)}`}</AppText>
      ) : null}
      <FactRow label="Call-out fee" value={formatFee(quote.callOutFeeCents)} />
      <FactRow label="Labour" value={formatFee(quote.labourCents)} />
      <FactRow label="Parts" value={formatFee(quote.partsCents)} />
      <View style={{ height: 1, backgroundColor: color.border }} />
      <FactRow label="Total" value={formatFee(quote.totalCents)} total />
      {quote.note ? <AppText>{previousCents != null ? `Note from the handyman: ${quote.note}` : quote.note}</AppText> : null}
      <AppText variant="xs" tone="textMuted">
        {paymentNote}
      </AppText>
    </View>
  );
}

export const CUSTOMER_PAYMENT_NOTE = "You pay the handyman directly after the job. HandySG doesn’t take payment in the app.";
export const HANDYMAN_PAYMENT_NOTE = "HandySG doesn’t take payment in the app yet. The customer pays you directly after the job is done.";
