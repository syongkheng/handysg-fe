import { useRef, useState, type ComponentRef } from "react";
import type { TextInput } from "react-native";
import { accountApi } from "@/api/account";
import { ApiError } from "@/api/ApiError";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppBar, Button, Screen, TextField } from "@/components";
import { SignedInOnly } from "@/features/account/SignedInOnly";
import { authErrorMessage } from "@/features/auth/authErrors";
import { NewPasswordFields, newPasswordReady } from "@/features/auth/NewPasswordFields";
import { Notice } from "@/features/auth/Notice";
import { StepHeader } from "@/features/auth/StepHeader";
import { useGoBack } from "@/hooks/useGoBack";
import { space } from "@/theme";

/** Change password, from Profile. The server signs out every other device and sends this one new tokens. */
export default function ChangePasswordScreen() {
  return (
    <Screen header={<AppBar title="Change password" parent="Profile" fallbackHref="/profile" />} gap={space[6]} keyboardInsets>
      <SignedInOnly reason="change your password">
        <ChangePassword />
      </SignedInOnly>
    </Screen>
  );
}

type Field = "current" | "new";

function ChangePassword() {
  const { getAccessToken, renewTokens } = useSessionActions();
  const leave = useGoBack("/profile");
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<{ field?: Field; message: string }>();
  const inFlight = useRef(false);
  const currentRef = useRef<ComponentRef<typeof TextInput>>(null);
  const ready = current.length > 0 && newPasswordReady(password, confirm);

  async function save() {
    if (!ready || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(undefined);
    try {
      await renewTokens(await accountApi.changePassword(current, password, getAccessToken()));
      setCurrent("");
      setPassword("");
      setConfirm("");
      setDone(true);
    } catch (e) {
      if (e instanceof ApiError && e.code === "incorrect_password") {
        setError({ field: "current", message: "That isn’t your current password. Please try again." });
        currentRef.current?.focus();
      } else if (e instanceof ApiError && e.code === "password_unchanged") {
        setError({ field: "new", message: "Please choose a password that’s different from your current one." });
      } else if (e instanceof ApiError && e.fieldName === "newPassword") {
        setError({ field: "new", message: e.message });
      } else {
        setError({ message: authErrorMessage(e) });
      }
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  if (done) {
    return (
      <>
        <Notice tone="success" title="Password changed">
          You’re still signed in here. Your other devices will be signed out, which can take up to 15 minutes.
        </Notice>
        <Button label="Done" onPress={leave} />
      </>
    );
  }

  return (
    <>
      <StepHeader icon="lock" title="Choose a new password">
        Changing it signs you out on your other devices.
      </StepHeader>
      <TextField
        ref={currentRef}
        label="Current password"
        value={current}
        onChangeText={(v) => {
          setCurrent(v);
          setError(undefined);
        }}
        secureToggle
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="current-password"
        textContentType="password"
        editable={!busy}
        error={error?.field === "current" ? error.message : undefined}
      />
      <NewPasswordFields
        label="New password"
        password={password}
        confirm={confirm}
        onPassword={(v) => {
          setPassword(v);
          setError(undefined);
        }}
        onConfirm={setConfirm}
        error={error?.field === "new" ? error.message : undefined}
        editable={!busy}
        onSubmit={() => void save()}
      />
      {error && !error.field ? <Notice title="Couldn’t change your password">{error.message}</Notice> : null}
      <Button label="Change password" onPress={() => void save()} loading={busy} disabled={!ready} />
    </>
  );
}
