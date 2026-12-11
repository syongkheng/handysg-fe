import { useState } from "react";
import { View } from "react-native";
import { ApiError } from "@/api/ApiError";
import { handymanApi, type ApplyInput, type HandymanApplication } from "@/api/handyman";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppText, Button, TextField, TextLink } from "@/components";
import { OptionCard } from "@/features/account/OptionCard";
import { Notice } from "@/features/auth/Notice";
import { StepHeader } from "@/features/auth/StepHeader";
import { TRADES, type TradeId } from "@/features/home/trades";
import { tradeName } from "@/features/jobs/jobFormat";
import { useT } from "@/i18n";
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
  const { t } = useT();
  const [trade, setTrade] = useState<TradeId | undefined>(initialTrade);
  const [drafts, setDrafts] = useState<Partial<Record<TradeId, Draft>>>({});
  const [errors, setErrors] = useState<ApplyErrors>({});
  // Filled in from an earlier application, if one has it.
  const [realName, setRealName] = useState(() => applications.find((a) => a.realName)?.realName ?? "");
  const [busy, setBusy] = useState(false);
  const licence = trade ? LICENCE_BY_TRADE[trade] : undefined;
  // A refresh can close the picked trade: let go of it, so its card says why instead. Not while
  // sending, when that is probably this very application arriving.
  const closedFor = (id: TradeId) => (renew ? renewClosedReason(applications, id) : closedReason(applications, id));
  if (trade && !busy && closedFor(trade)) {
    setTrade(undefined);
    setErrors({});
  }
  /** Only a rejected or expired application's own number is filled in; a file never is: a new one each time. */
  const draftOf = (id: TradeId | undefined, from = drafts): Draft =>
    (id && from[id]) || { licenceNo: applications.find((a) => a.trade === id && (a.status === "REJECTED" || a.status === "EXPIRED"))?.licenceNo ?? "" };
  const renewing = renew && !!initialTrade;
  const lockedReason = renewing ? renewClosedReason(applications, initialTrade) : undefined;
  const { licenceNo, file } = draftOf(trade);
  const edit = (id: TradeId, changes: Partial<Draft>) => setDrafts((current) => ({ ...current, [id]: { ...draftOf(id, current), ...changes } }));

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
          <StepHeader icon="shield" title={t("handyman.renewYour", { trade: tradeName(initialTrade).toLowerCase() })}>
            {t("handyman.renewBody")}
          </StepHeader>
          <AppText tone="textMuted">{t("handyman.currentWorks")}</AppText>
          {lockedReason ? <Notice tone="info" title={lockedReason} /> : null}
        </>
      ) : (
        <StepHeader icon="shield" title={t("handyman.yourTrade")}>
          {t("handyman.yourTradeBody")}
        </StepHeader>
      )}

      {renewing ? null : (
        <View style={{ gap: space[2] }}>
          <View accessibilityRole="radiogroup" accessibilityLabel={t("handyman.trade")} style={{ gap: space[3] }}>
            {TRADES.map((tr) => {
              const closed = closedReason(applications, tr.id);
              return (
                <OptionCard
                  key={tr.id}
                  title={tr.name}
                  hint={closed ?? (LICENCE_BY_TRADE[tr.id] === "NONE" ? t("handyman.noLicence") : t("handyman.licenceNeeded", { type: LICENCE_BY_TRADE[tr.id] }))}
                  selected={trade === tr.id}
                  onPress={() => chooseTrade(tr.id)}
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
          label={licence === "NONE" ? t("handyman.fullName") : t("handyman.fullNameLicence")}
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
          helper={t("handyman.nameHelper")}
        />
      ) : null}

      {trade && licence && licence !== "NONE" ? (
        <>
          <TextField
            label={t("handyman.licenceNo", { type: licence })}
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

      {errors.form ? <Notice title={t("handyman.cantSend")}>{errors.form}</Notice> : null}
      {/* Not awaited by the press: the button's loading state covers the request. */}
      <Button
        label={renewing ? t("handyman.submitRenewal") : t("handyman.submitApp")}
        onPress={() => void submit()}
        loading={busy}
        disabled={renewing ? !!lockedReason : openTrades(applications).length === 0}
      />
      {onBack ? (
        <View style={{ alignItems: "center" }}>
          <TextLink label={renewing ? t("common.back") : t("handyman.backToApps")} onPress={onBack} disabled={busy} />
        </View>
      ) : null}
    </>
  );
}
