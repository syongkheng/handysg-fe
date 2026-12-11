import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { ApiError } from "@/api/ApiError";
import { socialApi, type Identity, type SocialProvider, type SocialToken } from "@/api/social";
import { useSession, useSessionActions } from "@/auth/SessionProvider";
import { AppBar, AppText, Button, Card, Screen, StatusPill, TextField, TextLink } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { SignedInOnly } from "@/features/account/SignedInOnly";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { OtpInput, OTP_LENGTH } from "@/features/auth/OtpInput";
import { StepHeader } from "@/features/auth/StepHeader";
import { PROVIDERS, useProviders } from "@/features/social/providers";
import { SocialButton } from "@/features/social/SocialButton";
import { providerName, socialErrorMessage } from "@/features/social/socialErrors";
import { useT } from "@/i18n";
import { useRouter } from "expo-router";
import { space } from "@/theme";

/** Sign-in methods, from Profile: which of Google and Apple are linked, link one, unlink one (never the last way in). */
export default function SignInMethodsScreen() {
  const { t } = useT();
  return (
    <Screen header={<AppBar title={t("social.methods.bar")} parent={t("nav.profile")} fallbackHref="/profile" />} gap={space[6]} keyboardInsets>
      <SignedInOnly reason="manage your account and addresses">
        <Methods />
      </SignedInOnly>
    </Screen>
  );
}

/** What proves the person is at the keyboard before linking: their password, or a code emailed to them. */
type LinkProof = { password: string } | { challengeId: string; code: string };

function Methods() {
  const { t } = useT();
  const router = useRouter();
  const session = useSession();
  const { getAccessToken, renewTokens } = useSessionActions();
  const available = useProviders();
  const hasPassword = session.status === "signedIn" ? session.user.hasPassword !== false : true;

  const [identities, setIdentities] = useState<Identity[]>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [notice, setNotice] = useState<{ title: string; body?: string }>();
  const [error, setError] = useState<string>();
  const [unlinking, setUnlinking] = useState<Identity>();
  const [busy, setBusy] = useState(false);
  const [linking, setLinking] = useState<SocialProvider>();

  const [attempt, setAttempt] = useState(0);
  const load = useCallback(() => {
    setLoadFailed(false);
    setAttempt((n) => n + 1);
  }, []);
  useEffect(() => {
    let live = true;
    socialApi
      .identities(getAccessToken())
      .then((r) => live && setIdentities(r.identities))
      .catch(() => live && setLoadFailed(true));
    return () => {
      live = false;
    };
  }, [getAccessToken, attempt]);

  // The only way in: no password and a single linked account. The button stays, greyed out, with the reason.
  const onlyWay = !hasPassword && (identities?.length ?? 0) < 2;

  async function unlink(identity: Identity) {
    setUnlinking(undefined);
    setBusy(true);
    setError(undefined);
    setNotice(undefined);
    try {
      const res = await socialApi.unlink(identity.id, getAccessToken());
      // Every device was signed out; this one gets new tokens.
      await renewTokens(res);
      setIdentities(res.identities);
      setNotice({ title: t("social.methods.unlinked", { provider: providerName(identity.provider) }), body: t("social.methods.unlinkedBody") });
    } catch (e) {
      if (e instanceof ApiError && e.code === "last_sign_in_method") {
        setError(t("social.methods.onlyWay"));
        load();
      } else setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (loadFailed)
    return (
      <>
        <Notice>{t("social.methods.loadFail")}</Notice>
        <Button label={t("social.methods.retry")} variant="secondary" onPress={load} />
      </>
    );

  return (
    <>
      <StepHeader icon="lock" title={t("social.methods.title")}>
        {t("social.methods.body")}
      </StepHeader>

      {notice ? (
        <Notice tone="success" title={notice.title}>
          {notice.body}
        </Notice>
      ) : null}
      {error ? <Notice>{error}</Notice> : null}

      <Card>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space[3] }}>
          <AppText variant="md" weight={600} style={{ flex: 1 }}>
            {t("social.methods.password")}
          </AppText>
          <StatusPill label={hasPassword ? t("social.methods.passwordSet") : t("social.methods.passwordNone")} tone={hasPassword ? "success" : "neutral"} />
        </View>
        {!hasPassword ? <TextLink label={t("social.methods.setPassword")} onPress={() => router.push("/account/password")} /> : null}
      </Card>

      {identities
        ? PROVIDERS.map((provider) => {
            const linked = identities.find((i) => i.provider === provider);
            const name = providerName(provider);
            // Unlinking works whatever this device can do; linking needs the provider on and runnable here.
            if (!linked && !available[provider]) return null;
            return (
              <Card key={provider}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: space[3] }}>
                  <AppText variant="md" weight={600} style={{ flex: 1 }}>
                    {name}
                  </AppText>
                  <StatusPill label={linked ? t("social.methods.linked") : t("social.methods.notLinked")} tone={linked ? "success" : "neutral"} />
                </View>
                {linked ? (
                  <>
                    <Button label={t("social.methods.unlink", { provider: name })} variant="warning" disabled={onlyWay || busy} onPress={() => setUnlinking(linked)} />
                    {onlyWay ? (
                      <AppText variant="sm" tone="textMuted">
                        {t("social.methods.onlyWay")}
                      </AppText>
                    ) : null}
                  </>
                ) : linking === provider ? (
                  <LinkFlow
                    provider={provider}
                    hasPassword={hasPassword}
                    onDone={(list) => {
                      setLinking(undefined);
                      setIdentities(list);
                      setError(undefined);
                      setNotice({ title: t("social.methods.linkedOk", { provider: name }) });
                    }}
                    onCancel={() => setLinking(undefined)}
                  />
                ) : (
                  <Button
                    label={t("social.methods.link", { provider: name })}
                    variant="secondary"
                    onPress={() => {
                      setNotice(undefined);
                      setLinking(provider);
                    }}
                  />
                )}
              </Card>
            );
          })
        : null}

      {unlinking ? (
        <DangerDialog
          visible
          tone="warning"
          armDelayMs={500}
          title={t("social.methods.unlinkTitle", { provider: providerName(unlinking.provider) })}
          message={t("social.methods.unlinkMsg", { provider: providerName(unlinking.provider) })}
          confirmLabel={t("social.methods.unlinkConfirm")}
          cancelLabel={t("social.cancel")}
          onCancel={() => setUnlinking(undefined)}
          onConfirm={() => void unlink(unlinking)}
        />
      ) : null}
    </>
  );
}

/** Proof first (password, or an emailed code), then the provider's own sign-in, then the link. */
function LinkFlow({ provider, hasPassword, onDone, onCancel }: { provider: SocialProvider; hasPassword: boolean; onDone: (list: Identity[]) => void; onCancel: () => void }) {
  const { t } = useT();
  const { getAccessToken } = useSessionActions();
  const name = providerName(provider);
  const [password, setPassword] = useState("");
  const [challengeId, setChallengeId] = useState<string>();
  const [code, setCode] = useState("");
  const [proof, setProof] = useState<LinkProof>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function sendCode() {
    setBusy(true);
    setError(undefined);
    try {
      setChallengeId((await socialApi.proofCode("LINK_IDENTITY", getAccessToken())).challengeId);
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  function next() {
    if (hasPassword) {
      if (password) setProof({ password });
    } else if (challengeId && code.length === OTP_LENGTH) setProof({ challengeId, code });
  }

  async function onToken(token: SocialToken) {
    if (!proof) return;
    setError(undefined);
    try {
      onDone((await socialApi.link(token, proof, getAccessToken())).identities);
    } catch (e) {
      if (e instanceof ApiError && e.code === "incorrect_password") {
        setProof(undefined);
        setPassword("");
        setError(t("account.pw.currentWrong"));
      } else if (e instanceof ApiError && e.code === "otp_invalid") {
        setProof(undefined);
        setCode("");
        setError(t("auth.otpWrong"));
      } else if (e instanceof ApiError && e.code === "social_account_in_use") setError(t("social.methods.inUse", { provider: name }));
      else setError(socialErrorMessage(e, provider));
    }
  }

  return (
    <View style={{ gap: space[4] }}>
      {!proof ? (
        <>
          <AppText weight={600}>{t("social.methods.confirmTitle")}</AppText>
          <AppText tone="textMuted">{hasPassword ? t("social.methods.confirmPassword", { provider: name }) : t("social.methods.confirmCode", { provider: name })}</AppText>
          {hasPassword ? (
            <TextField label={t("auth.password")} value={password} onChangeText={(v) => { setPassword(v); setError(undefined); }} secureToggle autoCapitalize="none" autoCorrect={false} autoComplete="current-password" textContentType="password" onSubmitEditing={next} error={error} />
          ) : challengeId ? (
            <OtpInput value={code} onChange={(d) => { setCode(d); setError(undefined); }} onComplete={(d) => setProof({ challengeId, code: d })} error={!!error} disabled={busy} autoFocus />
          ) : null}
          {!hasPassword && error ? (
            <AppText variant="sm" tone="danger" accessibilityRole="alert">
              {error}
            </AppText>
          ) : null}
          {!hasPassword && !challengeId ? (
            <Button label={t("common.sendCode")} onPress={() => void sendCode()} loading={busy} />
          ) : (
            <Button label={t("common.continue")} onPress={next} disabled={hasPassword ? !password : code.length !== OTP_LENGTH} />
          )}
        </>
      ) : (
        <>
          <AppText weight={600}>{t("social.methods.chooseTitle", { provider: name })}</AppText>
          <SocialButton provider={provider} onToken={onToken} onError={(e) => setError(socialErrorMessage(e, provider))} />
          {error ? <Notice>{error}</Notice> : null}
        </>
      )}
      <TextLink label={t("social.cancel")} onPress={onCancel} />
    </View>
  );
}
