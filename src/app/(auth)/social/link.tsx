import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { ApiError } from "@/api/ApiError";
import { socialApi } from "@/api/social";
import { AppBar, AppText, Button, Screen, TextLink } from "@/components";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { OtpInput, OTP_LENGTH } from "@/features/auth/OtpInput";
import { StepHeader } from "@/features/auth/StepHeader";
import { useSocialDraft } from "@/features/social/SocialDraft";
import { useSocialResult } from "@/features/social/useSocialResult";
import { useT } from "@/i18n";
import { space } from "@/theme";

/** Matches the API's one-code-a-minute limit on link/start. */
const RESEND_COOLDOWN_SECONDS = 60;

/**
 * "Link to an account I already have": an emailed code goes to the HandySG account that holds the Google or
 * Apple account's email, if there is one. The wording and the answers are the same whether or not an account
 * exists, so this page never tells which. A right code attaches the sign-in to that account and logs in.
 */
export default function SocialLinkScreen() {
  const router = useRouter();
  const { t } = useT();
  const { draft, set } = useSocialDraft();
  const handle = useSocialResult();

  const [challengeId, setChallengeId] = useState<string>();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [cooldown, setCooldown] = useState(0);
  const inFlight = useRef(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  if (!draft) {
    return (
      <Screen header={<AppBar title={t("common.logIn")} parent={t("common.createAccount")} />}>
        <Notice tone="info">{t("social.signup.expired")}</Notice>
        <Button label={t("auth.goToLogin")} onPress={() => router.replace("/login")} />
      </Screen>
    );
  }
  const current = draft;

  function failed(e: unknown) {
    if (e instanceof ApiError && e.code === "otp_invalid") setError(t("auth.otpWrong"));
    else if (e instanceof ApiError && e.code === "social_signup_invalid") {
      set(null);
      setError(t("social.signup.expired"));
    } else setError(authErrorMessage(e));
  }

  async function send() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(undefined);
    try {
      const ch = await socialApi.linkStart(current.signupToken);
      setChallengeId(ch.challengeId);
      setCode("");
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (e) {
      failed(e);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function confirm(value: string) {
    if (!challengeId || value.length !== OTP_LENGTH || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(undefined);
    try {
      await handle(await socialApi.linkConfirm(current.signupToken, challengeId, value), current.provider);
    } catch (e) {
      failed(e);
      setCode("");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <Screen keyboardInsets header={<AppBar title={t("common.logIn")} parent={t("common.createAccount")} />} gap={space[6]}>
      <StepHeader icon="shield" title={t("social.link.title")}>
        {challengeId ? t("social.link.sent") : t("social.link.body")}
      </StepHeader>

      {challengeId ? (
        <>
          <View style={{ gap: space[3] }}>
            <OtpInput value={code} onChange={(d) => { setCode(d); if (d) setError(undefined); }} onComplete={confirm} error={!!error} disabled={busy} autoFocus />
            {error ? (
              <AppText variant="sm" tone="danger" accessibilityRole="alert">
                {error}
              </AppText>
            ) : null}
          </View>
          <Button label={t("social.link.link")} onPress={() => void confirm(code)} loading={busy} disabled={code.length !== OTP_LENGTH} />
          <View style={{ alignItems: "center" }}>
            {cooldown > 0 ? (
              <AppText variant="sm" tone="textMuted">
                {t("auth.didntGet", { n: String(cooldown) })}
              </AppText>
            ) : (
              <TextLink label={t("common.sendNewCode")} onPress={() => void send()} disabled={busy} />
            )}
          </View>
        </>
      ) : (
        <>
          {error ? <Notice>{error}</Notice> : null}
          <Button label={t("social.link.send")} onPress={() => void send()} loading={busy} />
        </>
      )}
    </Screen>
  );
}
