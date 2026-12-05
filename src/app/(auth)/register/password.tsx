import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { AppBar, Button, Screen, TextField } from "@/components";
import { readDateOfBirth } from "@/features/age/dateOfBirth";
import { PasswordChecklist } from "@/features/auth/PasswordChecklist";
import { PASSWORD_MAX_LENGTH, passwordMeetsRules } from "@/features/auth/passwordRules";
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

  const strong = passwordMeetsRules(password);
  const matches = confirm.length > 0 && confirm === password;
  // Only judge the confirmation once it's as long as the password, so it isn't red from the first character.
  const confirmNote = !confirm
    ? undefined
    : matches
      ? "Passwords match"
      : confirm.length >= password.length
        ? "Passwords don't match"
        : undefined;

  function onContinue() {
    update({ password });
    router.push("/register/email");
  }

  return (
    <Screen header={<AppBar title="Create account" parent="Date of birth" step={registerStep("Password")} />} gap={space[6]}>
      <StepHeader icon="lock" title="Create a password">
        You’ll use it with your username to log in.
      </StepHeader>

      <UsernameRow username={draft.username} onChange={() => router.dismissTo("/login")} />

      <View style={{ gap: space[3] }}>
        <TextField
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureToggle
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          textContentType="newPassword"
          passwordRules="minlength: 8; maxlength: 64; required: upper; required: lower; required: digit; required: special;"
          maxLength={PASSWORD_MAX_LENGTH}
          autoFocus
        />
        <PasswordChecklist password={password} />
      </View>

      <TextField
        label="Confirm password"
        value={confirm}
        onChangeText={setConfirm}
        secureToggle
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="new-password"
        textContentType="newPassword"
        maxLength={PASSWORD_MAX_LENGTH}
        error={confirmNote && !matches ? confirmNote : undefined}
        helper={matches ? "Passwords match" : undefined}
        returnKeyType="next"
        onSubmitEditing={() => strong && matches && onContinue()}
      />

      <Button label="Continue" onPress={onContinue} disabled={!strong || !matches} />
    </Screen>
  );
}
