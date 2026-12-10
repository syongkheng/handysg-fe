import { View } from "react-native";
import type { Quote } from "@/api/jobs";
import { AppText } from "@/components";
import { FactRow } from "./FactRow";
import { formatFee } from "./jobFormat";
import { t as tg, useT } from "@/i18n";
import { radius, space, useTheme } from "@/theme";

const STATUS_KEY = {
  PENDING: "panel.quote.status.PENDING",
  APPROVED: "panel.quote.status.APPROVED",
  DECLINED: "panel.quote.status.DECLINED",
  SUPERSEDED: "panel.quote.status.SUPERSEDED",
  WITHDRAWN: "panel.quote.status.WITHDRAWN",
} as const satisfies Record<Quote["status"], string>;

/** Design system "Quote card": a primary border, the line items, the total and how payment works. */
export function QuoteCard({ quote, paymentNote, previousCents }: { quote: Quote; paymentNote: string; /** A revised quote: the total it replaces. */ previousCents?: number | null }) {
  const { color } = useTheme();
  const { t } = useT();
  return (
    <View style={{ backgroundColor: color.surface, borderWidth: 2, borderColor: color.primary, borderRadius: radius.lg, padding: space[4], gap: space[3] }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: space[2] }}>
        <AppText overline tone="textMuted">
          {t("panel.quote.title")}
        </AppText>
        <AppText variant="xs" weight={600} tone="textMuted">
          {t(STATUS_KEY[quote.status])}
        </AppText>
      </View>
      {previousCents != null ? (
        <AppText weight={600}>{t("panel.quote.wasNow", { was: formatFee(previousCents), now: formatFee(quote.totalCents) })}</AppText>
      ) : null}
      <FactRow label={t("jobs.callOutFee")} value={formatFee(quote.callOutFeeCents)} />
      <FactRow label={t("panel.quote.labour")} value={formatFee(quote.labourCents)} />
      <FactRow label={t("panel.quote.parts")} value={formatFee(quote.partsCents)} />
      <View style={{ height: 1, backgroundColor: color.border }} />
      <FactRow label={t("panel.quote.total")} value={formatFee(quote.totalCents)} total />
      {quote.note ? <AppText>{previousCents != null ? t("panel.quote.noteFrom", { note: quote.note }) : quote.note}</AppText> : null}
      <AppText variant="xs" tone="textMuted">
        {paymentNote}
      </AppText>
    </View>
  );
}

/** The payment lines, in the language in use (functions, so they follow a language change). */
export const customerPaymentNote = () => tg("panel.quote.payCustomer");
export const handymanPaymentNote = () => tg("panel.quote.payHandyman");
