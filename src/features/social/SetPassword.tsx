import { useEffect, useState } from "react";
import { View } from "react-native";
import { ApiError } from "@/api/ApiError";
import { socialApi, type Identity, type Proof, type SocialProvider } from "@/api/social";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppText, Button } from "@/components";
import { authErrorMessage } from "@/features/auth/authErrors";
import { NewPasswordFields, newPasswordReady } from "@/features/auth/NewPasswordFields";
import { Notice } from "@/features/auth/Notice";
import { OtpInput, OTP_LENGTH } from "@/features/auth/OtpInput";
import { StepHeader } from "@/features/auth/StepHeader";
import { useGoBack } from "@/hooks/useGoBack";
import { useT } from "@/i18n";
import { space } from "@/theme";
import { PROVIDERS, useProviders } from "./providers";
import { SocialButton } from "./SocialButton";
import { providerName, socialErrorMessage } from "./socialErrors";

/**
 * "Set a password" for an account that signs in only with Google or Apple (Change password shows this instead
 * of asking for a current password it doesn't have). First proof it is them, with a fresh sign-in of a linked
 * account or a code emailed to the account, then choose the password. The server signs out the other devices
 * and sends this one new tokens.
 */
export function SetPassword() {
  const { t } = useT();
  const { getAccessToken, renewTokens } = useSessionActions();
  const leave = useGoBack("/profile");
  const available = useProviders();
  const [linked, setLinked] = useState<SocialProvider[]>([]);
  const [proof, setProof] = useState<{ kind: "social"; provider: SocialProvider; token: Proof } | { kind: "code"; challengeId: string; sentTo: string }>();
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string>();
  const [fieldError, setFieldError] = useState<string>();

  // Which linked accounts could prove it (works while Google and Apple sign-in are switched off: then it is the code only).
  useEffect(() => {
    let live = true;
    socialApi
      .identities(getAccessToken())
      .then((r) => live && setLinked(r.identities.map((i: Identity) => i.provider)))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [getAccessToken]);

  async function sendCode() {
    setBusy(true);
    setError(undefined);
    try {
      const ch = await socialApi.proofCode("SET_PASSWORD", getAccessToken());
      setProof({ kind: "code", challengeId: ch.challengeId, sentTo: ch.sentTo });
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const proofReady = proof?.kind === "social" || (proof?.kind === "code" && code.length === OTP_LENGTH);
  const ready = proofReady && newPasswordReady(password, confirm);

  async function save() {
    if (!proof || !ready || busy) return;
    const sent: Proof = proof.kind === "social" ? proof.token : { kind: "code", challengeId: proof.challengeId, code };
    setBusy(true);
    setError(undefined);
    setFieldError(undefined);
    try {
      await renewTokens(await socialApi.setPassword(password, sent, getAccessToken()));
      setPassword("");
      setConfirm("");
      setDone(true);
    } catch (e) {
      if (e instanceof ApiError && e.code === "otp_invalid") {
        setCode("");
        setError(t("auth.otpWrong"));
      } else if (e instanceof ApiError && e.code === "social_token_invalid") {
        // A sign-in is good for one try: ask for a fresh one.
        setProof(undefined);
        setError(socialErrorMessage(e, proof.kind === "social" ? proof.provider : "google"));
      } else if (e instanceof ApiError && e.fieldName === "newPassword") setFieldError(e.message);
      else setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (done)
    return (
      <>
        <Notice tone="success" title={t("social.setpw.done")}>
          {t("social.setpw.doneBody")}
        </Notice>
        <Button label={t("common.done")} onPress={leave} />
      </>
    );

  return (
    <>
      <StepHeader icon="lock" title={t("social.setpw.title")}>
        {t("social.setpw.body")}
      </StepHeader>

      {!proof ? (
        <View style={{ gap: space[4] }}>
          <AppText weight={600}>{t("social.setpw.confirmTitle")}</AppText>
          {PROVIDERS.filter((p) => linked.includes(p) && available[p]).map((p) => (
            <SocialButton
              key={p}
              provider={p}
              onToken={(token) => {
                setError(undefined);
                setProof({ kind: "social", provider: p, token: { kind: "social", ...token } });
              }}
              onError={(e) => setError(socialErrorMessage(e, p))}
            />
          ))}
          <Button label={t("social.setpw.byCode")} variant="secondary" onPress={() => void sendCode()} loading={busy} />
          {error ? <Notice>{error}</Notice> : null}
        </View>
      ) : (
        <>
          {proof.kind === "code" ? (
            <View style={{ gap: space[3] }}>
              <AppText tone="textMuted">
                {t("auth.codeSentPre")}
                <AppText weight={600}>{proof.sentTo}</AppText>
                {t("auth.codeSentPost")}
              </AppText>
              <OtpInput value={code} onChange={(d) => { setCode(d); if (d) setError(undefined); }} error={!!error} disabled={busy} autoFocus />
            </View>
          ) : (
            <Notice tone="success">{t("social.setpw.confirmed", { provider: providerName(proof.provider) })}</Notice>
          )}
          <NewPasswordFields
            // i18n-ok
            label="New password"
            password={password}
            confirm={confirm}
            onPassword={(v) => {
              setPassword(v);
              setFieldError(undefined);
            }}
            onConfirm={setConfirm}
            error={fieldError}
            editable={!busy}
            onSubmit={() => void save()}
          />
          {error ? <Notice>{error}</Notice> : null}
          <Button label={t("social.setpw.set")} onPress={() => void save()} loading={busy} disabled={!ready} />
        </>
      )}
    </>
  );
}
