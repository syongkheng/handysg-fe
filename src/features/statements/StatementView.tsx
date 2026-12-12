import { useRouter } from "expo-router";
import { useState } from "react";
import { Share, View } from "react-native";
import type { Statement, StatementSide } from "@/api/statements";
import { AppText, Button, Card, Section, TextLink } from "@/components";
import { Notice } from "@/features/auth/Notice";
import { FactRow } from "@/features/jobs/FactRow";
import { formatDate, tradeName } from "@/features/jobs/jobFormat";
import { useSupportOn } from "@/features/support/useSupportOptions";
import { money, useT } from "@/i18n";
import { space } from "@/theme";
import { PaymentForm } from "./PaymentForm";
import { entryLine, licenceText, shareText, stateText, statementDay } from "./statementText";

/**
 * One job statement: the fixed wording, the job's amounts, and this person's own payment record with a neutral state.
 * Statements are rendered from the server's fields only (no address, description, full name or licence number) and
 * the page never shows the other side's amount, method or date.
 */
export function StatementView({ statement, side, onChange, onStale }: { statement: Statement; side: StatementSide; onChange: (s: Statement) => void; onStale: () => void }) {
  const { t } = useT();
  const router = useRouter();
  const [shareError, setShareError] = useState(false);
  const day = statementDay(statement);
  const state = stateText(statement.paymentState, side);
  const licence = statement.counterpart ? licenceText(statement.counterpart.licenceType) : null;
  // Chat is open only while the job is DONE (it is read only once completed), so only then is it a way to sort a difference out.
  const chatOpen = statement.status === "DONE";

  async function share() {
    setShareError(false);
    try {
      await Share.share({ message: shareText(statement, side) });
    } catch {
      setShareError(true);
    }
  }

  return (
    <>
      <Card>
        <AppText variant="sm" tone="textMuted">
          {t("statements.disclaimer")}
        </AppText>
      </Card>

      <Section title={t("statements.sectionJob")}>
        <Card>
          <FactRow label={t("statements.service")} value={tradeName(statement.trade)} />
          {day ? <FactRow label={t("statements.date")} value={formatDate(day)} /> : null}
          {statement.counterpart ? <FactRow label={t("statements.handyman")} value={[statement.counterpart.username, licence].filter(Boolean).join(" · ")} /> : null}
          <FactRow label={t("statements.callOut")} value={money(statement.callOutFeeCents)} />
          <FactRow label={t("statements.labour")} value={money(statement.labourCents)} />
          <FactRow label={t("statements.parts")} value={money(statement.partsCents)} />
          <FactRow label={t("statements.total")} value={money(statement.totalCents)} total />
        </Card>
      </Section>

      <Section title={t("statements.sectionPayment")}>
        <Card>
          <AppText weight={600} accessibilityLiveRegion="polite" accessibilityLabel={t("statements.stateA11y", { state })}>
            {state}
          </AppText>
          {statement.paymentState === "DIFFERENT" ? (
            <AppText variant="sm" tone="textMuted">
              {t("statements.state.differentNote")}
            </AppText>
          ) : null}
          {statement.paymentState === "DIFFERENT" && chatOpen ? (
            <TextLink
              label={t("statements.chatLink")}
              icon="chevronRight"
              onPress={() => router.push(side === "CUSTOMER" ? { pathname: "/job/[id]/messages", params: { id: statement.jobId } } : { pathname: "/work/[id]/messages", params: { id: statement.jobId } })}
            />
          ) : null}
          {statement.paymentState === "DIFFERENT" ? <SupportLink jobId={statement.jobId} /> : null}
          {statement.myEntry ? (
            <View style={{ gap: space[1] }}>
              <AppText variant="sm" tone="textMuted">
                {t("statements.yourEntry")}
              </AppText>
              <AppText weight={600}>{entryLine(statement.myEntry)}</AppText>
            </View>
          ) : null}
          {statement.canEdit ? (
            <>
              <PaymentForm statement={statement} side={side} onSaved={onChange} onStale={onStale} />
              {statement.closesOn ? (
                <AppText variant="sm" tone="textMuted">
                  {t("statements.changeUntil", { date: formatDate(statement.closesOn) })}
                </AppText>
              ) : null}
            </>
          ) : (
            <AppText variant="sm" tone="textMuted">
              {statement.myEntry && statement.closesOn ? t("statements.closedOn", { date: formatDate(statement.closesOn) }) : t("statements.closedNoEntry")}
            </AppText>
          )}
        </Card>
      </Section>

      {shareError ? <Notice title={t("statements.shareFailed")} /> : null}
      <Button label={t("statements.share")} variant="secondary" accessibilityLabel={t("statements.shareA11y")} onPress={share} />
    </>
  );
}

/** Contact support about this payment record: drawn only while the server has support on, and only asked for when the amounts differ. */
function SupportLink({ jobId }: { jobId: string }) {
  const { t } = useT();
  const router = useRouter();
  const supportOn = useSupportOn();
  if (!supportOn) return null;
  return <TextLink label={t("support.statementLink")} icon="chevronRight" onPress={() => router.push({ pathname: "/support/new", params: { category: "PAYMENT_RECORD", jobId } })} />;
}
