import { useRouter } from "expo-router";
import { useState } from "react";
import { AppBar, Button, Screen } from "@/components";
import { readDateOfBirth } from "@/features/age/dateOfBirth";
import { NewPasswordFields, newPasswordReady } from "@/features/auth/NewPasswordFields";
import { registerStep, useRegisterDraft } from "@/features/auth/RegisterDraft";
import { StartAtLogin } from "@/features/auth/StartAtLogin";
import { StepHeader } from "@/features/auth/StepHeader";
import { UsernameRow } from "@/features/auth/UsernameRow";
import { space } from "@/theme";

/** Sign-up step 2 of 5: choose a password (live checklist) and confirm it. */
export default function RegisterPasswordStep() {
  const router = useRouter();
  const { draft, update } = useRegisterDraft();
  const [password, setPassword] = useState(draft.password);
  const [confirm, setConfirm] = useState(draft.password);

  if (!draft.username || !readDateOfBirth(draft.dateOfBirth).iso) return <StartAtLogin />;

  const ready = newPasswordReady(password, confirm);

  function onContinue() {
    update({ password });
    router.push("/register/email");
  }

  return (
    <Screen keyboardInsets header={<AppBar title="Create account" parent="Date of birth" step={registerStep("Password")} />} gap={space[6]}>
      <StepHeader icon="lock" title="Create a password">
        You’ll use it with your username to log in.
      </StepHeader>

      <UsernameRow username={draft.username} onChange={() => router.dismissTo("/login")} />

      <NewPasswordFields password={password} confirm={confirm} onPassword={setPassword} onConfirm={setConfirm} onSubmit={() => ready && onContinue()} autoFocus />

      <Button label="Continue" onPress={onContinue} disabled={!ready} />
    </Screen>
  );
}
