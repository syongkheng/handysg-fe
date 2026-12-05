import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { ApiError } from "@/api/ApiError";
import { authApi } from "@/api/auth";
import { AppBar, AppText, Button, Screen, TextField, TextLink } from "@/components";
import { authErrorMessage } from "@/features/auth/authErrors";
import { NewPasswordFields, newPasswordReady } from "@/features/auth/NewPasswordFields";
import { Notice } from "@/features/auth/Notice";
import { OtpInput, OTP_LENGTH } from "@/features/auth/OtpInput";
import { RESEND_COOLDOWN_SECONDS, resetRequests } from "@/features/auth/resetRequests";
import { USERNAME_PATTERN } from "@/features/auth/passwordRules";
import { StepHeader } from "@/features/auth/StepHeader";
import { space } from "@/theme";

/**
 * Forgotten password, from the log-in screen: ask for a code by username, then type the code and a
 * new password. The server answers the same whether or not the account can be reset, and never
 * says where the code went, so neither does this page. It ends back at log-in.
 */
export default function ForgotPasswordScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ username?: string }>();
  const prefill = typeof params.username === "string" && USERNAME_PATTERN.test(params.username) ? params.username : "";

  const [username, setUsername] = useState(prefill);
  const [challengeId, setChallengeId] = useState<string>();
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ field?: "username" | "code" | "password"; message: string }>();
  const [resent, setResent] = useState(false);
  /** Back within a minute of asking: no new code was requested. */
  const [earlier, setEarlier] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const inFlight = useRef(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  /** One request at a time, however fast the taps. */
  async function once(run: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(undefined);
    try {
      await run();
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  const sendCode = (again: boolean) =>
    once(async () => {
      const name = username.trim();
      if (!name) return setError({ field: "username", message: "Please enter your username." });
      setResent(false);
      const recent = resetRequests.recent(name);
      setEarlier(!!recent);
      if (recent) {
        setChallengeId(recent.challengeId);
        setCooldown(recent.secondsLeft);
        return;
      }
      try {
        const { challengeId: id } = await authApi.forgotPassword(name);
        resetRequests.remember(name, id);
        setChallengeId(id);
        setCode("");
        setCooldown(RESEND_COOLDOWN_SECONDS);
        setResent(again);
      } catch (e) {
        setError({ field: again ? undefined : "username", message: authErrorMessage(e) });
      }
    });

  const ready = code.length === OTP_LENGTH && newPasswordReady(password, confirm);

  const reset = () =>
    once(async () => {
      if (!challengeId || !ready) return;
      try {
        await authApi.resetPassword(challengeId, code, password);
        resetRequests.forget(username.trim());
        setPassword("");
        setConfirm("");
        setDone(true);
      } catch (e) {
        if (e instanceof ApiError && e.code === "otp_invalid") {
          setCode("");
          setError({ field: "code", message: "That code is wrong or has expired. Try again, or send a new one." });
        } else if (e instanceof ApiError && e.fieldName === "newPassword") {
          setError({ field: "password", message: e.message });
        } else {
          setError({ message: authErrorMessage(e) });
        }
      }
    });

  const header = <AppBar title="Reset password" parent="Log in" fallbackHref="/login" />;

  if (done) {
    return (
      <Screen header={header} gap={space[6]}>
        <StepHeader icon="checkCircle" title="Your password is changed">
          Log in with the new one. Your devices have been signed out, which can take up to 15 minutes.
        </StepHeader>
        <Button label="Back to log in" onPress={() => router.dismissTo("/login")} />
      </Screen>
    );
  }

  if (!challengeId) {
    return (
      <Screen header={header} gap={space[6]} keyboardInsets>
        <StepHeader icon="lock" title="Forgot your password?">
          Tell us your username and we’ll email a 6-digit code so you can set a new one.
        </StepHeader>
        <TextField
          label="Username"
          value={username}
          onChangeText={(t) => {
            setUsername(t);
            setError(undefined);
          }}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          textContentType="username"
          returnKeyType="send"
          onSubmitEditing={() => void sendCode(false)}
          maxLength={30}
          error={error?.message}
          autoFocus={!prefill}
        />
        <Button label="Email me a code" onPress={() => void sendCode(false)} loading={busy} />
      </Screen>
    );
  }

  return (
    <Screen header={header} gap={space[6]} keyboardInsets>
      <StepHeader icon="mail" title="Set a new password">
        {earlier
          ? "You asked less than a minute ago, so we haven’t sent another. If a code was emailed then, use that one."
          : "If that account can be reset, we’ve emailed a code to its address. It expires in 10 minutes."}
      </StepHeader>

      <View style={{ gap: space[3] }}>
        <OtpInput
          value={code}
          onChange={(d) => {
            setCode(d);
            if (d) setError(undefined);
          }}
          error={error?.field === "code"}
          disabled={busy}
          autoFocus
        />
        <AppText
          variant="sm"
          tone={error?.field === "code" ? "danger" : "textMuted"}
          accessibilityLiveRegion="polite"
          accessibilityRole={error?.field === "code" ? "alert" : undefined}
        >
          {error?.field === "code" ? error.message : resent ? "We’ve sent a new code. Earlier ones no longer work." : "Can’t find it? Check your spam or promotions folder."}
        </AppText>
        <View style={{ alignItems: "flex-start" }}>
          {cooldown > 0 ? (
            <AppText variant="sm" tone="textMuted">{`You can send a new code in ${cooldown}s`}</AppText>
          ) : (
            <TextLink label="Send a new code" onPress={() => void sendCode(true)} disabled={busy} />
          )}
        </View>
      </View>

      <NewPasswordFields
        label="New password"
        password={password}
        confirm={confirm}
        onPassword={(v) => {
          setPassword(v);
          setError(undefined);
        }}
        onConfirm={setConfirm}
        error={error?.field === "password" ? error.message : undefined}
        editable={!busy}
        onSubmit={() => void reset()}
      />

      {error && !error.field ? <Notice title="Couldn’t change your password">{error.message}</Notice> : null}
      <Button label="Set new password" onPress={() => void reset()} loading={busy} disabled={!ready} />
    </Screen>
  );
}
