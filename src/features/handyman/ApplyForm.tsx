import { useState } from "react";
import { View } from "react-native";
import { ApiError } from "@/api/ApiError";
import { handymanApi, type ApplyInput, type HandymanApplication } from "@/api/handyman";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppText, Button, TextField, TextLink } from "@/components";
import { OptionCard } from "@/features/account/OptionCard";
import { Notice } from "@/features/auth/Notice";
import { StepHeader } from "@/features/auth/StepHeader";
import { TRADES, type TradeId } from "@/features/home/trades.en";
import { tradeName } from "@/features/jobs/jobFormat.en";
import { space } from "@/theme";
import { applyErrors, checkApplication, closedReason, LICENCE_BY_TRADE, openTrades, renewClosedReason, type ApplyErrors } from "./applyRules";
import type { LicenceFile } from "./licenceFile";
import { LicenceFileField } from "./LicenceFileField";

/** What has been typed and picked for one trade (the name is the person's, so all trades share it). A licence only belongs to the trade it was entered for. */
interface Draft {
  licenceNo: string;
  file?: LicenceFile;
}

/**
 * The application form: one of the trades still open to them (the others are shown greyed out, with
 * why), their full name and, for plumbers and electricians, their licence number and a copy of the
 * licence. Each trade keeps its own number and file. What was typed and picked stays on
 * any error, so it can be fixed or sent again. With `renew`, it renews the licence of `initialTrade`
 * instead: the same form and endpoint, with that trade fixed.
 */
export function ApplyForm({
  applications,
  initialTrade,
  renew = false,
  onBack,
  onApplied,
  onConflict,
}: {
  /** What they've applied for already. */
  applications: readonly HandymanApplication[];
  /** Picked to begin with, when applying again. */
  initialTrade?: TradeId;
  /** Renewing the licence of `initialTrade`: the trade can't be changed. */
  renew?: boolean;
  /** Leaves the form for the list of applications, if there is one to go back to. */
  onBack?: () => void;
  onApplied: (application: HandymanApplication) => void;
  /** The server says they can't apply for `trade` (409): already applied, or the profile is suspended. */
  onConflict: (trade: TradeId, message: string) => void;
}) {
  const { getAccessToken } = useSessionActions();
  const [trade, setTrade] = useState<TradeId | undefined>(initialTrade);
  const [drafts, setDrafts] = useState<Partial<Record<TradeId, Draft>>>({});
  const [errors, setErrors] = useState<ApplyErrors>({});
  // Filled in from an earlier application, if one has it.
  const [realName, setRealName] = useState(() => applications.find((a) => a.realName)?.realName ?? "");
  const [busy, setBusy] = useState(false);
  const licence = trade ? LICENCE_BY_TRADE[trade] : undefined;
  // A refresh can close the picked trade: let go of it, so its card says why instead. Not while
  // sending, when that is probably this very application arriving.
  const closedFor = (t: TradeId) => (renew ? renewClosedReason(applications, t) : closedReason(applications, t));
  if (trade && !busy && closedFor(trade)) {
    setTrade(undefined);
    setErrors({});
  }
  /** Only a rejected or expired application's own number is filled in; a file never is: a new one each time. */
  const draftOf = (t: TradeId | undefined, from = drafts): Draft =>
    (t && from[t]) || { licenceNo: applications.find((a) => a.trade === t && (a.status === "REJECTED" || a.status === "EXPIRED"))?.licenceNo ?? "" };
  const renewing = renew && !!initialTrade;
  const lockedReason = renewing ? renewClosedReason(applications, initialTrade) : undefined;
  const { licenceNo, file } = draftOf(trade);
  const edit = (t: TradeId, changes: Partial<Draft>) => setDrafts((current) => ({ ...current, [t]: { ...draftOf(t, current), ...changes } }));

  function chooseTrade(next: TradeId) {
    setTrade(next);
    setErrors({});
  }

  async function submit() {
    const problems = checkApplication(trade, realName, licenceNo, !!file);
    setErrors(problems);
    if (!trade || Object.keys(problems).length > 0) return;
    // checkApplication has made sure a licensed trade has its file.
    const name = realName.trim();
    const input: ApplyInput = trade === "LOCKSMITH" ? { trade, realName: name } : { trade, realName: name, licenceNo: licenceNo.trim(), licenceFile: file!.data };

    setBusy(true);
    try {
      onApplied(await handymanApi.apply(input, getAccessToken()));
    } catch (e) {
      if (e instanceof ApiError && e.httpStatus === 409) onConflict(trade, e.message);
      else setErrors(applyErrors(e, trade));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {renewing ? (
        <>
          <StepHeader icon="shield" title={`Renew your ${tradeName(initialTrade).toLowerCase()} licence`}>
            Give your full name and your renewed licence.
          </StepHeader>
          <AppText tone="textMuted">Your current licence keeps working until it expires.</AppText>
          {lockedReason ? <Notice tone="info" title={lockedReason} /> : null}
        </>
      ) : (
        <StepHeader icon="shield" title="Your trade">
          Pick the one trade you’re applying for and give your full name. Plumbers and electricians also give their licence.
        </StepHeader>
      )}

      {renewing ? null : (
        <View style={{ gap: space[2] }}>
          <View accessibilityRole="radiogroup" accessibilityLabel="Trade" style={{ gap: space[3] }}>
            {TRADES.map((t) => {
              const closed = closedReason(applications, t.id);
              return (
                <OptionCard
                  key={t.id}
                  title={t.name}
                  hint={closed ?? (LICENCE_BY_TRADE[t.id] === "NONE" ? "No licence needed" : `${LICENCE_BY_TRADE[t.id]} licence needed`)}
                  selected={trade === t.id}
                  onPress={() => chooseTrade(t.id)}
                  disabled={busy || !!closed}
                />
              );
            })}
          </View>
          {errors.trade ? (
            <AppText variant="xs" tone="danger" accessibilityLiveRegion="polite">
              {errors.trade}
            </AppText>
          ) : null}
        </View>
      )}

      {trade ? (
        <TextField
          label={licence === "NONE" ? "Full name" : "Full name (as on your licence)"}
          value={realName}
          onChangeText={(value) => {
            setRealName(value);
            setErrors((current) => ({ ...current, realName: undefined }));
          }}
          // No maxLength, as for the licence number below.
          autoCapitalize="words"
          autoCorrect={false}
          autoComplete="name"
          textContentType="name"
          editable={!busy}
          error={errors.realName}
          helper="HandySG staff who review your application will see it."
        />
      ) : null}

      {trade && licence && licence !== "NONE" ? (
        <>
          <TextField
            label={`${licence} licence number`}
            value={licenceNo}
            onChangeText={(value) => {
              edit(trade, { licenceNo: value });
              setErrors((current) => ({ ...current, licenceNo: undefined }));
            }}
            // No maxLength: a pasted number that's too long is reported, never silently cut.
            autoCapitalize="characters"
            autoCorrect={false}
            editable={!busy}
            error={errors.licenceNo}
          />
          <LicenceFileField
            key={trade}
            file={file}
            onChange={(next) => {
              edit(trade, { file: next });
              setErrors((current) => ({ ...current, licenceFile: undefined }));
            }}
            onError={(message) => setErrors((current) => ({ ...current, licenceFile: message }))}
            error={errors.licenceFile}
            disabled={busy}
          />
        </>
      ) : null}

      {errors.form ? <Notice title="Couldn’t send your application">{errors.form}</Notice> : null}
      {/* Not awaited by the press: the button's loading state covers the request. */}
      <Button
        label={renewing ? "Submit renewal" : "Submit application"}
        onPress={() => void submit()}
        loading={busy}
        disabled={renewing ? !!lockedReason : openTrades(applications).length === 0}
      />
      {onBack ? (
        <View style={{ alignItems: "center" }}>
          <TextLink label={renewing ? "Back" : "Back to my applications"} onPress={onBack} disabled={busy} />
        </View>
      ) : null}
    </>
  );
}
