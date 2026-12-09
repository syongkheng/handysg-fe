import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { ApiError } from "@/api/ApiError";
import { authApi } from "@/api/auth";
import { AppBar, AppText, Button, Screen, TextLink } from "@/components";
import { authErrorMessage } from "@/features/auth/authErrors";
import { OtpInput, OTP_LENGTH } from "@/features/auth/OtpInput";
import { RESET_STEPS, useResetDraft } from "@/features/auth/ResetDraft";
import { RESEND_COOLDOWN_SECONDS, resetRequests } from "@/features/auth/resetRequests";
import { StepHeader } from "@/features/auth/StepHeader";
import { space } from "@/theme";

/**
 * Forgotten password, step 2 of 3: type the emailed code. A right one is swapped for a reset token
 * that is kept in memory only (never in the URL), and the page moves on to the new password.
 */
export default function ForgotPasswordCodeScreen() {
  const router = useRouter();
  const { draft, update } = useResetDraft();
  const { challengeId, username, earlier } = draft;

  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [resent, setResent] = useState(false);
  const [cooldown, setCooldown] = useState(() => resetRequests.recent(username)?.secondsLeft ?? RESEND_COOLDOWN_SECONDS);
  const inFlight = useRef(false);

  // Opened without asking for a code (a link, a reload): back to the start.
  useEffect(() => {
    if (!challengeId) router.replace("/forgot-password");
  }, [challengeId, router]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function verify(value: string) {
    if (!challengeId || value.length !== OTP_LENGTH || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(undefined);
    try {
      const { resetToken } = await authApi.verifyResetCode(challengeId, value);
      // The code is used up: asking again must send a new one.
      resetRequests.forget(username);
      update({ resetToken });
      router.replace("/forgot-password/new");
    } catch (e) {
      setError(
        e instanceof ApiError && e.code === "otp_invalid"
          ? "That code is wrong or has expired. Try again, or send a new one."
          : authErrorMessage(e),
      );
      setCode("");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function sendAgain() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(undefined);
    setResent(false);
    try {
      const recent = resetRequests.recent(username);
      if (recent) {
        update({ challengeId: recent.challengeId, earlier: true });
        setCooldown(recent.secondsLeft);
        return;
      }
      const { challengeId: id } = await authApi.forgotPassword(username);
      resetRequests.remember(username, id);
      update({ challengeId: id, earlier: false });
      setCode("");
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setResent(true);
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  const header = <AppBar title="Check your email" parent="Reset password" fallbackHref="/forgot-password" step={{ current: 2, total: RESET_STEPS }} />;
  if (!challengeId) return null;

  return (
    <Screen header={header} gap={space[6]} keyboardInsets>
      <StepHeader icon="mail" title="Enter your code">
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
          onComplete={verify}
          error={!!error}
          disabled={busy}
          autoFocus
        />
        <AppText
          variant="sm"
          tone={error ? "danger" : "textMuted"}
          accessibilityLiveRegion="polite"
          accessibilityRole={error ? "alert" : undefined}
        >
          {error ?? (resent ? "We’ve sent a new code. Earlier ones no longer work." : "Can’t find it? Check your spam or promotions folder.")}
        </AppText>
        <View style={{ alignItems: "flex-start" }}>
          {cooldown > 0 ? (
            <AppText variant="sm" tone="textMuted">{`You can send a new code in ${cooldown}s`}</AppText>
          ) : (
            <TextLink label="Send a new code" onPress={() => void sendAgain()} disabled={busy} />
          )}
        </View>
      </View>

      <Button label="Continue" onPress={() => void verify(code)} loading={busy} disabled={code.length !== OTP_LENGTH} />
    </Screen>
  );
}
