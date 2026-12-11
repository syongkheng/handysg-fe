import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState, type ComponentRef } from "react";
import { View, type TextInput } from "react-native";
import { ApiError } from "@/api/ApiError";
import { authApi } from "@/api/auth";
import { knownReason } from "@/auth/loginReasons";
import { AppBar, AppText, Button, Card, Screen, TextField, TextLink } from "@/components";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { USERNAME_PATTERN } from "@/features/auth/passwordRules";
import { useRegisterDraft } from "@/features/auth/RegisterDraft";
import { StepHeader } from "@/features/auth/StepHeader";
import { anyProvider, useProviders } from "@/features/social/providers";
import { usableNames } from "@/features/social/socialErrors";
import { SocialSignIn } from "@/features/social/SocialSignIn";
import { UsernameRow } from "@/features/auth/UsernameRow";
import { useCloseAuthFlow } from "@/features/auth/useCloseAuthFlow";
import { reasonText } from "@/auth/reasonText";
import { useT } from "@/i18n";
import { space } from "@/theme";

type Phase = "username" | "password" | "notFound";

/**
 * Identifier-first log-in. Step one asks only for the username:
 *   - it exists  → the password field appears → email code (/verify) → signed in
 *   - it doesn't → offer to create an account with that username (/register)
 * `reason` completes "Log in to …" and is only shown when it's one the app itself sends. `expired=1`
 * adds a "Your session has expired" notice (sent by SessionProvider when renewing fails).
 */
export default function LoginScreen() {
  const router = useRouter();
  const { t } = useT();
  const close = useCloseAuthFlow();
  const { reset } = useRegisterDraft();
  const params = useLocalSearchParams<{ reason?: string; expired?: string }>();
  const reason = knownReason(params.reason);
  // Opened by SessionProvider after the session couldn't be renewed.
  const expired = params.expired === "1";

  const [phase, setPhase] = useState<Phase>("username");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const providers = useProviders();
  const trimmed = username.trim();

  async function onContinue() {
    if (!trimmed) {
      setError(t("auth.usernameRequired"));
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      const { exists } = await authApi.identify(trimmed);
      setPhase(exists ? "password" : "notFound");
      if (exists) setTimeout(() => passwordRef.current?.focus(), 50);
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function onLogIn() {
    if (!password) {
      setError(t("auth.passwordRequired"));
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      const ch = await authApi.login(trimmed, password);
      setPassword("");
      router.push({
        pathname: "/verify",
        params: { challengeId: ch.challengeId, sentTo: ch.sentTo, purpose: ch.purpose },
      });
    } catch (e) {
      setError(
        e instanceof ApiError && e.code === "invalid_login_credentials"
          ? // The same for every account, so it never says whether this one has a password: it just points at the other ways in.
            anyProvider(providers)
            ? `${t("auth.wrongPassword")} ${t("social.noPassword", { providers: usableNames(providers) })}`
            : t("auth.wrongPassword")
          : authErrorMessage(e),
      );
    } finally {
      setBusy(false);
    }
  }

  function changeUsername() {
    setPhase("username");
    setPassword("");
    setError(undefined);
  }

  function createAccount() {
    reset(trimmed);
    router.push("/register");
  }

  const canSignUp = USERNAME_PATTERN.test(trimmed);

  return (
    <Screen keyboardInsets header={<AppBar title={t("common.logIn")} action="close" onBack={close} />} gap={space[6]}>
      {expired ? (
        <Notice tone="info" title={t("auth.sessionExpiredTitle")}>
          {t("auth.sessionExpiredBody")}
        </Notice>
      ) : null}
      <StepHeader icon={phase === "password" ? "lock" : "profile"} title={reason ? t("auth.logInTo", { reason: reasonText(reason) }) : t("auth.logInOrSignUp")}>
        {phase === "password" ? t("auth.enterPasswordCode") : t("auth.enterUsername")}
      </StepHeader>

      {phase === "username" ? (
        <>
          <TextField
            label={t("auth.username")}
            value={username}
            onChangeText={(v) => {
              setUsername(v);
              setError(undefined);
            }}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            textContentType="username"
            returnKeyType="next"
            onSubmitEditing={onContinue}
            maxLength={30}
            error={error}
            autoFocus
          />
          <Button label={t("common.continue")} onPress={onContinue} loading={busy} />
          <SocialSignIn />
        </>
      ) : null}

      {phase === "password" ? (
        <>
          <UsernameRow username={trimmed} onChange={changeUsername} />
          <TextField
            ref={passwordRef}
            label={t("auth.password")}
            value={password}
            onChangeText={(v) => {
              setPassword(v);
              setError(undefined);
            }}
            secureToggle
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={onLogIn}
            error={error}
          />
          <Button label={t("common.logIn")} onPress={onLogIn} loading={busy} />
          <View style={{ alignItems: "center" }}>
            <TextLink label={t("auth.forgotPassword")} onPress={() => router.push({ pathname: "/forgot-password", params: { username: trimmed } })} disabled={busy} />
          </View>
          <SocialSignIn />
        </>
      ) : null}

      {phase === "notFound" ? (
        <Card>
          <AppText variant="md" accessibilityRole="header">
            {t("auth.noAccount", { name: trimmed })}
          </AppText>
          {canSignUp ? (
            <>
              <AppText tone="textMuted">{t("auth.createWithUsername")}</AppText>
              <Button label={t("common.createAccount")} onPress={createAccount} height="tall" />
            </>
          ) : (
            <Notice tone="info">{t("auth.usernameRules")}</Notice>
          )}
          <TextLink label={t("auth.tryDifferentUsername")} onPress={changeUsername} />
        </Card>
      ) : null}
    </Screen>
  );
}
