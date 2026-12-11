import { useRouter } from "expo-router";
import { useState } from "react";
import { AppBar, Button, Screen } from "@/components";
import { readDateOfBirth } from "@/features/age/dateOfBirth";
import { NewPasswordFields, newPasswordReady } from "@/features/auth/NewPasswordFields";
import { registerStep, useRegisterDraft } from "@/features/auth/RegisterDraft";
import { StartAtLogin } from "@/features/auth/StartAtLogin";
import { StepHeader } from "@/features/auth/StepHeader";
import { UsernameRow } from "@/features/auth/UsernameRow";
import { useT } from "@/i18n";
import { space } from "@/theme";

/** Sign-up step 2 of 5: choose a password (live checklist) and confirm it. */
export default function RegisterPasswordStep() {
  const router = useRouter();
  const { draft, update } = useRegisterDraft();
  const { t } = useT();
  const [password, setPassword] = useState(draft.password);
  const [confirm, setConfirm] = useState(draft.password);

  if (!draft.username || !readDateOfBirth(draft.dateOfBirth).iso) return <StartAtLogin />;

  const ready = newPasswordReady(password, confirm);

  function onContinue() {
    update({ password });
    router.push("/register/email");
  }

  return (
    <Screen keyboardInsets header={<AppBar title={t("common.createAccount")} parent={t("auth.dob")} step={registerStep("Password")} />} gap={space[6]}>
      <StepHeader icon="lock" title={t("auth.createPasswordTitle")}>
        {t("auth.createPasswordBody")}
      </StepHeader>

      <UsernameRow username={draft.username} onChange={() => router.dismissTo("/login")} />

      <NewPasswordFields password={password} confirm={confirm} onPassword={setPassword} onConfirm={setConfirm} onSubmit={() => ready && onContinue()} autoFocus />

      <Button label={t("common.continue")} onPress={onContinue} disabled={!ready} />
    </Screen>
  );
}
