import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { authApi } from "@/api/auth";
import { AppBar, Button, Screen, TextField } from "@/components";
import { authErrorMessage } from "@/features/auth/authErrors";
import { USERNAME_PATTERN } from "@/features/auth/passwordRules";
import { RESET_STEPS, useResetDraft } from "@/features/auth/ResetDraft";
import { resetRequests } from "@/features/auth/resetRequests";
import { StepHeader } from "@/features/auth/StepHeader";
import { useT } from "@/i18n";
import { space } from "@/theme";

/**
 * Forgotten password, step 1 of 3, from the log-in screen: ask for a code by username. The server
 * answers the same whether or not the account can be reset, and never says where the code went,
 * so neither does this page. Step 2 checks the code, step 3 sets the password.
 */
export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { draft, update } = useResetDraft();
  const { t } = useT();
  const params = useLocalSearchParams<{ username?: string }>();
  const prefill = typeof params.username === "string" && USERNAME_PATTERN.test(params.username) ? params.username : "";

  const [username, setUsername] = useState(prefill || draft.username);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const inFlight = useRef(false);

  async function sendCode() {
    if (inFlight.current) return;
    const name = username.trim();
    if (!name) return setError(t("auth.enterUsernamePlease"));
    inFlight.current = true;
    setBusy(true);
    setError(undefined);
    try {
      // Within a minute of asking, no new code is sent: the earlier id is the one that still works.
      const recent = resetRequests.recent(name);
      let challengeId: string;
      if (recent) {
        challengeId = recent.challengeId;
      } else {
        challengeId = (await authApi.forgotPassword(name)).challengeId;
        resetRequests.remember(name, challengeId);
      }
      update({ username: name, challengeId, resetToken: undefined, earlier: !!recent });
      router.push("/forgot-password/code");
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <Screen header={<AppBar title={t("auth.resetPassword")} parent={t("common.logIn")} fallbackHref="/login" step={{ current: 1, total: RESET_STEPS }} />} gap={space[6]} keyboardInsets>
      <StepHeader icon="lock" title={t("auth.forgotTitle")}>
        {t("auth.forgotBody")}
      </StepHeader>
      <TextField
        label={t("auth.username")}
        value={username}
        onChangeText={(text) => {
          setUsername(text);
          setError(undefined);
        }}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
        textContentType="username"
        returnKeyType="send"
        onSubmitEditing={() => void sendCode()}
        maxLength={30}
        error={error}
        autoFocus={!prefill}
      />
      <Button label={t("auth.emailCode")} onPress={() => void sendCode()} loading={busy} />
    </Screen>
  );
}
