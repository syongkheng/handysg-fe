import { useState } from "react";
import { View } from "react-native";
import { ApiError } from "@/api/ApiError";
import { handymanApi, type ApplyInput, type HandymanApplication } from "@/api/handyman";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppText, Button, TextField } from "@/components";
import { OptionCard } from "@/features/account/OptionCard";
import { Notice } from "@/features/auth/Notice";
import { StepHeader } from "@/features/auth/StepHeader";
import { TRADES, type TradeId } from "@/features/home/trades";
import { space } from "@/theme";
import { applyErrors, checkApplication, LICENCE_BY_TRADE, type ApplyErrors } from "./applyRules";
import type { LicenceFile } from "./licenceFile";
import { LicenceFileField } from "./LicenceFileField";

/**
 * The application form: one trade and, for plumbers and electricians, their licence number and a
 * copy of the licence. What was typed and picked stays on any error, so it can be fixed or sent again.
 */
export function ApplyForm({
  initial,
  onApplied,
  onConflict,
}: {
  /** Filled in when applying again. */
  initial?: { trade: TradeId; licenceNo: string | null };
  onApplied: (application: HandymanApplication) => void;
  /** The server says they can't apply (409): already applied, or the profile is suspended. */
  onConflict: (message: string) => void;
}) {
  const { getAccessToken } = useSessionActions();
  const [trade, setTrade] = useState<TradeId | undefined>(initial?.trade);
  const [licenceNo, setLicenceNo] = useState(initial?.licenceNo ?? "");
  // A new file every time: applying again never reuses the old one.
  const [file, setFile] = useState<LicenceFile>();
  const [errors, setErrors] = useState<ApplyErrors>({});
  const [busy, setBusy] = useState(false);
  const licence = trade ? LICENCE_BY_TRADE[trade] : undefined;

  function chooseTrade(next: TradeId) {
    setTrade(next);
    setErrors({});
  }

  async function submit() {
    const problems = checkApplication(trade, licenceNo, !!file);
    setErrors(problems);
    if (!trade || Object.keys(problems).length > 0) return;
    // checkApplication has made sure a licensed trade has its file.
    const input: ApplyInput = trade === "LOCKSMITH" ? { trade } : { trade, licenceNo: licenceNo.trim(), licenceFile: file!.data };

    setBusy(true);
    try {
      onApplied(await handymanApi.apply(input, getAccessToken()));
    } catch (e) {
      if (e instanceof ApiError && e.httpStatus === 409) onConflict(e.message);
      else setErrors(applyErrors(e, trade));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <StepHeader icon="shield" title="Your trade">
        Pick the one trade you’re applying for. Plumbers and electricians also give their licence.
      </StepHeader>

      <View style={{ gap: space[2] }}>
        <View accessibilityRole="radiogroup" accessibilityLabel="Trade" style={{ gap: space[3] }}>
          {TRADES.map((t) => (
            <OptionCard
              key={t.id}
              title={t.name}
              hint={LICENCE_BY_TRADE[t.id] === "NONE" ? "No licence needed" : `${LICENCE_BY_TRADE[t.id]} licence needed`}
              selected={trade === t.id}
              onPress={() => chooseTrade(t.id)}
            />
          ))}
        </View>
        {errors.trade ? (
          <AppText variant="xs" tone="danger" accessibilityLiveRegion="polite">
            {errors.trade}
          </AppText>
        ) : null}
      </View>

      {licence && licence !== "NONE" ? (
        <>
          <TextField
            label={`${licence} licence number`}
            value={licenceNo}
            onChangeText={(value) => {
              setLicenceNo(value);
              setErrors((current) => ({ ...current, licenceNo: undefined }));
            }}
            // No maxLength: a pasted number that's too long is reported, never silently cut.
            autoCapitalize="characters"
            autoCorrect={false}
            editable={!busy}
            error={errors.licenceNo}
          />
          <LicenceFileField
            file={file}
            onChange={(next) => {
              setFile(next);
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
      <Button label="Submit application" onPress={() => void submit()} loading={busy} />
    </>
  );
}
