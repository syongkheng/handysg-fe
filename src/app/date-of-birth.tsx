import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { accountApi } from "@/api/account";
import { ApiError } from "@/api/ApiError";
import { authApi } from "@/api/auth";
import { useSession, useSessionActions } from "@/auth/SessionProvider";
import { AppBar, Button, Screen } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { ageInYears, EMPTY_DATE, formatDateOfBirth, isAdult, MINIMUM_AGE, readDateOfBirth } from "@/features/age/dateOfBirth";
import { DateOfBirthField } from "@/features/age/DateOfBirthField";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { StepHeader } from "@/features/auth/StepHeader";
import { AgreementNotice } from "@/features/legal/AgreementNotice";
import { LinkRow } from "@/features/settings/LinkRow";
import { SettingsGroup } from "@/features/settings/SettingsGroup";
import { space } from "@/theme";

/** The second tap of a double tap on Continue must not confirm the date. */
const CONFIRM_ARM_MS = 500;

/**
 * Shown instead of the app to a signed-in account that can't use it for its age (see the guards in
 * src/app/_layout.tsx): one that has yet to give its date of birth, or one locked for being under
 * 18. There is no way back or past; the account can still read the legal pages, take a copy of its
 * data, delete itself or log out.
 */
export default function DateOfBirthScreen() {
  const session = useSession();
  const locked = session.status === "signedIn" && session.user.ageStatus === "BLOCKED";
  const { signOut } = useSessionActions();

  return (
    <Screen keyboardInsets header={<AppBar title={locked ? "Account locked" : "Date of birth"} action="none" />} gap={space[6]}>
      {locked ? (
        <>
          <StepHeader icon="lock" title="Sorry, this account is locked">
            HandySG is only for people aged 18 and over. Any unfinished jobs have been closed. You can still get a copy of your data, delete your
            account or log out.
          </StepHeader>
          <SettingsGroup title="Legal">
            <LinkRow label="Terms and Conditions" href="/terms" />
            <LinkRow label="Privacy policy" href="/privacy" />
          </SettingsGroup>
        </>
      ) : (
        // Links to both legal pages sit above its Continue button.
        <DateOfBirthForm />
      )}
      <SettingsGroup title="Your data">
        <LinkRow label="Export my data" href="/account/export" />
        <LinkRow label="Delete account" href="/account/delete" tone="danger" />
      </SettingsGroup>
      <Button label="Log out" variant="secondary" onPress={signOut} />
    </Screen>
  );
}

/** Asked once. The date is read back before it is sent, because it can't be changed afterwards. */
function DateOfBirthForm() {
  const router = useRouter();
  const { getAccessToken, updateUser } = useSessionActions();
  const [value, setValue] = useState(EMPTY_DATE);
  const [error, setError] = useState<string>();
  const [problem, setProblem] = useState<string>();
  const [confirming, setConfirming] = useState<string>();
  const [busy, setBusy] = useState(false);

  function onContinue() {
    const read = readDateOfBirth(value);
    setError(read.error);
    setProblem(undefined);
    if (read.iso) setConfirming(read.iso);
  }

  async function save(dateOfBirth: string) {
    setConfirming(undefined);
    setBusy(true);
    try {
      updateUser(await accountApi.giveDateOfBirth(dateOfBirth, getAccessToken()));
    } catch (e) {
      try {
        // Already given (on another device, or an answer that never arrived): catch up with the account.
        if (e instanceof ApiError && e.httpStatus === 409) return updateUser(await authApi.me(getAccessToken()));
        if (e instanceof ApiError && e.fieldName === "dateOfBirth") setError("Please check the day, month and year.");
        else setProblem(authErrorMessage(e));
      } catch (again) {
        setProblem(authErrorMessage(again));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <StepHeader
        icon="calendar"
        title="Oops, we’re missing your date of birth"
        lines={["HandySG is for people aged 18 and over, so we need it once before you carry on.", "Don’t worry, we keep it encrypted."]}
      />
      <DateOfBirthField
        value={value}
        onChange={(v) => {
          setValue(v);
          setError(undefined);
        }}
        error={error}
      />
      {problem ? <Notice title="We couldn’t save that just yet">{problem}</Notice> : null}
      <View style={{ gap: space[4] }}>
        <AgreementNotice doing="continuing" onTerms={() => router.push("/terms")} onPrivacy={() => router.push("/privacy")} />
        <Button label="Continue" onPress={onContinue} loading={busy} />
      </View>
      {confirming ? <ConfirmDate iso={confirming} onConfirm={() => save(confirming)} onCancel={() => setConfirming(undefined)} /> : null}
    </>
  );
}

/**
 * Reads the date back before it is sent. One that makes them under 18 locks the account for good, so
 * that is said outright, in the destructive style, with going back to correct it as the other
 * choice. The server decides; this only warns.
 */
function ConfirmDate({ iso, onConfirm, onCancel }: { iso: string; onConfirm: () => void; onCancel: () => void }) {
  const date = formatDateOfBirth(iso);
  const age = ageInYears(iso);
  const common = { visible: true, armDelayMs: CONFIRM_ARM_MS, onConfirm, onCancel };
  return isAdult(iso) ? (
    <DangerDialog
      {...common}
      tone="primary"
      title="Just checking"
      message={`You entered ${date}. Please make sure it’s right, because it can’t be changed once saved.`}
      confirmLabel="Yes, that’s right"
      cancelLabel="Change the date"
    />
  ) : (
    <DangerDialog
      {...common}
      tone="danger"
      title="This will lock your account"
      message={`You entered ${date}, which makes you ${age} ${age === 1 ? "year" : "years"} old. HandySG is only for people aged ${MINIMUM_AGE} and over, so if you confirm, your account will be locked and any unfinished jobs closed. This can’t be undone in the app. If that’s a typo, go back and correct it.`}
      confirmLabel="Confirm and lock my account"
      cancelLabel="Go back and correct the date"
    />
  );
}
