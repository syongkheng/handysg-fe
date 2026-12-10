import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ApiError } from "@/api/ApiError";
import { authApi } from "@/api/auth";
import { AppBar, Button, Screen } from "@/components";
import { authErrorMessage } from "@/features/auth/authErrors";
import { NewPasswordFields, newPasswordReady } from "@/features/auth/NewPasswordFields";
import { Notice } from "@/features/auth/Notice";
import { RESET_STEPS, useResetDraft } from "@/features/auth/ResetDraft";
import { StepHeader } from "@/features/auth/StepHeader";
import { space } from "@/theme";

/**
 * Forgotten password, step 3 of 3: choose the new password. The reset token from step 2 is kept in
 * memory only. A password the server refuses keeps the token; a token the server no longer accepts
 * (used, expired or replaced) is dropped and the person starts again. Ends back at log-in.
 */
export default function ForgotPasswordNewScreen() {
  const router = useRouter();
  const { draft, update, clear } = useResetDraft();
  const { resetToken } = draft;

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState(false);
  const [expired, setExpired] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ field?: "password"; message: string }>();
  const inFlight = useRef(false);

  // Opened without a checked code (a link, a reload): back to the start.
  useEffect(() => {
    if (!resetToken && !done && !expired) router.replace("/forgot-password");
  }, [resetToken, done, expired, router]);

  const ready = newPasswordReady(password, confirm);

  async function submit() {
    if (!resetToken || !ready || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(undefined);
    try {
      await authApi.resetPassword(resetToken, password);
      clear();
      setPassword("");
      setConfirm("");
      setDone(true);
    } catch (e) {
      if (e instanceof ApiError && e.code === "otp_invalid") {
        setPassword("");
        setConfirm("");
        setExpired(true);
        update({ resetToken: undefined, challengeId: undefined });
      } else if (e instanceof ApiError && e.fieldName === "newPassword") {
        setError({ field: "password", message: e.message });
      } else {
        setError({ message: authErrorMessage(e) });
      }
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  const header = <AppBar title="New password" parent="Reset password" fallbackHref="/forgot-password" step={{ current: 3, total: RESET_STEPS }} />;

  if (done) {
    return (
      <Screen header={<AppBar title="Reset password" action="none" />} gap={space[6]}>
        <StepHeader icon="checkCircle" title="Your password is changed">
          Log in with the new one. Your devices have been signed out, which can take up to 15 minutes.
        </StepHeader>
        <Button label="Back to log in" onPress={() => router.dismissTo("/login")} />
      </Screen>
    );
  }

  if (expired) {
    return (
      <Screen header={header} gap={space[6]}>
        <StepHeader icon="lock" title="This step has expired">
          For your safety the code only works for a short while. Start again and we’ll email you a new one.
        </StepHeader>
        <Button label="Start again" onPress={() => router.replace("/forgot-password")} />
      </Screen>
    );
  }

  if (!resetToken) return null;

  return (
    <Screen header={header} gap={space[6]} keyboardInsets>
      <StepHeader icon="lock" title="Set a new password">
        Choose a new password. All your devices will be signed out.
      </StepHeader>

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
        autoFocus
        onSubmit={() => void submit()}
      />

      {error && !error.field ? <Notice title="Couldn’t change your password">{error.message}</Notice> : null}
      <Button label="Set new password" onPress={() => void submit()} loading={busy} disabled={!ready} />
    </Screen>
  );
}
