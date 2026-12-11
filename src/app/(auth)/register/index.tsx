import { useRouter } from "expo-router";
import { useState } from "react";
import { AppBar, Button, Screen } from "@/components";
import { isAdult, readDateOfBirth, underAgeMessage } from "@/features/age/dateOfBirth";
import { DateOfBirthField } from "@/features/age/DateOfBirthField";
import { registerStep, useRegisterDraft } from "@/features/auth/RegisterDraft";
import { StartAtLogin } from "@/features/auth/StartAtLogin";
import { StepHeader } from "@/features/auth/StepHeader";
import { SocialSignIn } from "@/features/social/SocialSignIn";
import { UsernameRow } from "@/features/auth/UsernameRow";
import { useT } from "@/i18n";
import { space } from "@/theme";

/**
 * Sign-up step 1 of 5: the date of birth, asked first so that someone under 18 stops here with
 * nothing sent or stored. The server checks it again when the account is created.
 */
export default function RegisterDateOfBirthStep() {
  const router = useRouter();
  const { draft, update } = useRegisterDraft();
  const { t } = useT();
  const [tried, setTried] = useState(false);

  if (!draft.username) return <StartAtLogin />;

  const { iso, error } = readDateOfBirth(draft.dateOfBirth);
  const underAge = !!iso && !isAdult(iso);

  function onContinue() {
    setTried(true);
    if (iso && !underAge) router.push("/register/password");
  }

  return (
    // i18n-ok
    <Screen keyboardInsets header={<AppBar title={t("common.createAccount")} parent={t("common.logIn")} step={registerStep("Date of birth")} />} gap={space[6]}>
      <StepHeader icon="calendar" title={t("auth.dobTitle")} lines={[t("auth.dobLine1"), t("auth.dobLine2")]} />

      <UsernameRow username={draft.username} onChange={() => router.back()} />

      <DateOfBirthField
        value={draft.dateOfBirth}
        onChange={(dateOfBirth) => {
          setTried(false);
          update({ dateOfBirth });
        }}
        error={tried ? (error ?? (underAge ? underAgeMessage() : undefined)) : undefined}
        autoFocus
      />

      <Button label={t("common.continue")} onPress={onContinue} />
      <SocialSignIn />
    </Screen>
  );
}
