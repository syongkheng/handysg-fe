import { useRef, useState } from "react";
import { View } from "react-native";
import { statementsApi, PAYMENT_METHODS, type PaymentMethod, type Statement, type StatementSide } from "@/api/statements";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppText, Button, FilterChips, TextField } from "@/components";
import { Notice } from "@/features/auth/Notice";
import { sgDate } from "@/features/jobs/jobFormat";
import { money, useT } from "@/i18n";
import { space } from "@/theme";
import { amountInput, isStale, methodLabel, parseAmount, statementErrorMessage, validateEntry, type EntryErrors } from "./statementText";

/**
 * "Record your payment" (or "Correct your payment record"): what this person says was paid or received. The amount starts
 * as the approved total; a different amount is allowed and says so. Nothing here says HandySG checked anything. The server
 * decides who may still change it (`canEdit`); the form is only drawn then.
 */
export function PaymentForm({ statement, side, onSaved, onStale }: { statement: Statement; side: StatementSide; onSaved: (s: Statement) => void; onStale: () => void }) {
  const { t } = useT();
  const { getAccessToken } = useSessionActions();
  const mine = statement.myEntry;
  const [amount, setAmount] = useState(amountInput(mine?.amountCents ?? statement.totalCents));
  const [method, setMethod] = useState<PaymentMethod | undefined>(mine?.method);
  const [paidOn, setPaidOn] = useState(mine?.paidOn ?? statement.completedDate ?? sgDate(0));
  const [errors, setErrors] = useState<EntryErrors>({});
  const [failure, setFailure] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const cents = parseAmount(amount);
  const differs = cents !== null && cents !== statement.totalCents;
  const handyman = side === "HANDYMAN";
  const example = sgDate(0);

  async function submit() {
    if (busyRef.current) return;
    setSaved(false);
    setFailure(undefined);
    const checked = validateEntry({ amount, method, paidOn }, statement.scheduledDate);
    if (!checked.entry) {
      setErrors(checked.errors);
      return;
    }
    setErrors({});
    busyRef.current = true;
    setBusy(true);
    try {
      const next = await statementsApi.put(side, statement.jobId, checked.entry, getAccessToken());
      onSaved(next);
      setSaved(true);
    } catch (e) {
      setFailure(statementErrorMessage(e));
      if (isStale(e)) onStale();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: space[3] }}>
      <AppText variant="md" weight={600}>
        {mine ? t("statements.correctTitle") : t("statements.recordTitle")}
      </AppText>
      <TextField
        label={handyman ? t("statements.amountReceived") : t("statements.amountPaid")}
        value={amount}
        onChangeText={(v) => {
          setAmount(v);
          setSaved(false);
        }}
        keyboardType="decimal-pad"
        inputMode="decimal"
        error={errors.amount}
        helper={handyman ? t("statements.amountHelperHandyman") : t("statements.amountHelper")}
        editable={!busy}
      />
      {differs ? (
        <AppText variant="sm" tone="textMuted">
          {t("statements.differsFromTotal", { total: money(statement.totalCents) })}
        </AppText>
      ) : null}
      <View style={{ gap: space[2] }}>
        <AppText variant="sm" weight={600}>
          {t("statements.method")}
        </AppText>
        <FilterChips
          label={t("statements.method")}
          options={PAYMENT_METHODS.map((m) => ({ value: m, label: methodLabel(m) }))}
          value={method}
          onChange={(m) => {
            setMethod(m);
            setSaved(false);
          }}
          disabled={busy}
        />
        {errors.method ? (
          <AppText variant="sm" tone="danger" accessibilityRole="alert" accessibilityLiveRegion="polite">
            {errors.method}
          </AppText>
        ) : null}
      </View>
      <TextField
        label={handyman ? t("statements.dateReceived") : t("statements.datePaid")}
        value={paidOn}
        onChangeText={(v) => {
          setPaidOn(v);
          setSaved(false);
        }}
        keyboardType="numbers-and-punctuation"
        autoCapitalize="none"
        autoCorrect={false}
        error={errors.date}
        helper={t("statements.dateHelper", { example })}
        editable={!busy}
      />
      {failure ? <Notice title={t("statements.err.cantSave")}>{failure}</Notice> : null}
      {saved ? (
        <AppText variant="sm" tone="success" accessibilityLiveRegion="polite" accessibilityRole="alert">
          {t("statements.saved")}
        </AppText>
      ) : null}
      <Button label={busy ? t("statements.saving") : mine ? t("statements.saveCorrection") : t("statements.save")} onPress={submit} loading={busy} />
    </View>
  );
}
