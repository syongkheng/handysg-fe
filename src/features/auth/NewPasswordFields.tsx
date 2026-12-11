import { View } from "react-native";
import { TextField } from "@/components";
import { useT } from "@/i18n";
import { space } from "@/theme";
import { PasswordChecklist } from "./PasswordChecklist";
import { PASSWORD_MAX_LENGTH, passwordMeetsRules } from "./passwordRules";

/** Whether a new password and its repeat can be sent. */
export const newPasswordReady = (password: string, confirm: string) => passwordMeetsRules(password) && confirm === password;

/** Choosing a password: the field with its live checklist, then the same again to catch typos. */
export function NewPasswordFields({
  label = "Password",
  password,
  confirm,
  onPassword,
  onConfirm,
  error,
  editable = true,
  autoFocus = false,
  onSubmit,
}: {
  label?: "Password" | "New password";
  password: string;
  confirm: string;
  onPassword: (value: string) => void;
  onConfirm: (value: string) => void;
  /** What the server said about the new password. */
  error?: string;
  editable?: boolean;
  autoFocus?: boolean;
  onSubmit: () => void;
}) {
  const { t } = useT();
  const matches = confirm.length > 0 && confirm === password;
  // Only judge the confirmation once it's as long as the password, so it isn't red from the first character.
  const mismatch = !matches && confirm.length > 0 && confirm.length >= password.length;
  const field = {
    secureToggle: true,
    autoCapitalize: "none",
    autoCorrect: false,
    autoComplete: "new-password",
    textContentType: "newPassword",
    maxLength: PASSWORD_MAX_LENGTH,
    editable,
  } as const;
  return (
    <>
      <View style={{ gap: space[3] }}>
        <TextField
          {...field}
          label={label === "Password" ? t("auth.password") : t("auth.newPassword")}
          value={password}
          onChangeText={onPassword}
          passwordRules="minlength: 8; maxlength: 64; required: upper; required: lower; required: digit; required: special;"
          error={error}
          autoFocus={autoFocus}
        />
        <PasswordChecklist password={password} />
      </View>
      <TextField
        {...field}
        label={label === "Password" ? t("auth.confirmPassword") : t("auth.confirmNew")}
        value={confirm}
        onChangeText={onConfirm}
        error={mismatch ? t("auth.noMatch") : undefined}
        helper={matches ? t("auth.match") : undefined}
        returnKeyType="next"
        onSubmitEditing={onSubmit}
      />
    </>
  );
}
