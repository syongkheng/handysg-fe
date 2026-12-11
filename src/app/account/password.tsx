import { useRef, useState, type ComponentRef } from "react";
import type { TextInput } from "react-native";
import { accountApi } from "@/api/account";
import { ApiError } from "@/api/ApiError";
import { useSession, useSessionActions } from "@/auth/SessionProvider";
import { AppBar, Button, Screen, TextField } from "@/components";
import { SignedInOnly } from "@/features/account/SignedInOnly";
import { authErrorMessage } from "@/features/auth/authErrors";
import { NewPasswordFields, newPasswordReady } from "@/features/auth/NewPasswordFields";
import { Notice } from "@/features/auth/Notice";
import { StepHeader } from "@/features/auth/StepHeader";
import { SetPassword } from "@/features/social/SetPassword";
import { useGoBack } from "@/hooks/useGoBack";
import { useT } from "@/i18n";
import { space } from "@/theme";

/** Change password, from Profile. The server signs out every other device and sends this one new tokens. */
export default function ChangePasswordScreen() {
  const { t } = useT();
  return (
    <Screen header={<AppBar title={t("account.pw.bar")} parent={t("nav.profile")} fallbackHref="/profile" />} gap={space[6]} keyboardInsets>
      <SignedInOnly reason="change your password">
        <PasswordOrFirst />
      </SignedInOnly>
    </Screen>
  );
}

/** An account with no password (Google or Apple only) has nothing to change: it sets a first one. Decided once
 * the session is known, then kept, so the page doesn't swap forms when the new tokens arrive. */
function PasswordOrFirst() {
  const session = useSession();
  const [noPassword] = useState(session.status === "signedIn" && session.user.hasPassword === false);
  return noPassword ? <SetPassword /> : <ChangePassword />;
}


type Field = "current" | "new";

function ChangePassword() {
  const { getAccessToken, renewTokens } = useSessionActions();
  const leave = useGoBack("/profile");
  const { t } = useT();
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
        setError({ field: "current", message: t("account.pw.currentWrong") });
        currentRef.current?.focus();
      } else if (e instanceof ApiError && e.code === "password_unchanged") {
        setError({ field: "new", message: t("account.pw.unchanged") });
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
        <Notice tone="success" title={t("account.pw.changed")}>
          {t("account.pw.changedBody")}
        </Notice>
        <Button label={t("common.done")} onPress={leave} />
      </>
    );
  }

  return (
    <>
      <StepHeader icon="lock" title={t("account.pw.chooseNew")}>
        {t("account.pw.chooseNewBody")}
      </StepHeader>
      <TextField
        ref={currentRef}
        label={t("account.pw.current")}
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
        // i18n-ok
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
      {error && !error.field ? <Notice title={t("auth.cantChange")}>{error.message}</Notice> : null}
      <Button label={t("account.pw.bar")} onPress={() => void save()} loading={busy} disabled={!ready} />
    </>
  );
}
