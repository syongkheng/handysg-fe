import { useRouter } from "expo-router";
import { useState } from "react";
import { AppBar, Button, Screen } from "@/components";
import { isAdult, readDateOfBirth, UNDER_AGE_MESSAGE } from "@/features/age/dateOfBirth";
import { DateOfBirthField } from "@/features/age/DateOfBirthField";
import { registerStep, useRegisterDraft } from "@/features/auth/RegisterDraft";
import { StartAtLogin } from "@/features/auth/StartAtLogin";
import { StepHeader } from "@/features/auth/StepHeader";
import { UsernameRow } from "@/features/auth/UsernameRow";
import { space } from "@/theme";

/**
 * Sign-up step 1 of 5: the date of birth, asked first so that someone under 18 stops here with
 * nothing sent or stored. The server checks it again when the account is created.
 */
export default function RegisterDateOfBirthStep() {
  const router = useRouter();
  const { draft, update } = useRegisterDraft();
  const [tried, setTried] = useState(false);

  if (!draft.username) return <StartAtLogin />;

  const { iso, error } = readDateOfBirth(draft.dateOfBirth);
  const underAge = !!iso && !isAdult(iso);

  function onContinue() {
    setTried(true);
    if (iso && !underAge) router.push("/register/password");
  }

  return (
    <Screen keyboardInsets header={<AppBar title="Create account" parent="Log in" step={registerStep("Date of birth")} />} gap={space[6]}>
      <StepHeader icon="calendar" title="What’s your date of birth?" lines={["HandySG is for people aged 18 and over.", "Don’t worry, we keep it encrypted."]} />

      <UsernameRow username={draft.username} onChange={() => router.back()} />

      <DateOfBirthField
        value={draft.dateOfBirth}
        onChange={(dateOfBirth) => {
          setTried(false);
          update({ dateOfBirth });
        }}
        error={tried ? (error ?? (underAge ? UNDER_AGE_MESSAGE : undefined)) : undefined}
        autoFocus
      />

      <Button label="Continue" onPress={onContinue} />
    </Screen>
  );
}
