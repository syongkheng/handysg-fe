import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { accountApi } from "@/api/account";
import { ApiError } from "@/api/ApiError";
import { authApi } from "@/api/auth";
import { socialApi, type SocialToken } from "@/api/social";
import { useSession, useSessionActions } from "@/auth/SessionProvider";
import { AppBar, AppText, Button, Card, Icon, Screen, TextField, TextLink } from "@/components";
import { LiveJobsWarning } from "@/features/account/LiveJobsWarning";
import { DangerDialog } from "@/features/account/DangerDialog";
import { SignedInOnly } from "@/features/account/SignedInOnly";
import { useSettingsParent } from "@/features/age/useSettingsParent";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { OtpInput, OTP_LENGTH } from "@/features/auth/OtpInput";
import { StepHeader } from "@/features/auth/StepHeader";
import { DeleteProof } from "@/features/social/DeleteProof";
import { socialErrorMessage } from "@/features/social/socialErrors";
import { t as tg, useT } from "@/i18n";
import { size, space, useTheme } from "@/theme";

type Phase = "review" | "password" | "code" | "done";

const RESEND_COOLDOWN_SECONDS = 60;

const whatGoes = () => [tg("account.del.goes1"), tg("account.del.goes2"), tg("account.del.goes3"), tg("account.del.goes4"), tg("account.del.goes5"), tg("account.del.goes6"), tg("account.del.goes7")];

/**
 * Delete account: review what's removed → a danger dialog to confirm → password → the 6-digit
 * code emailed to the account → a final red button. The server anonymises and deletes the data
 * and signs out every device; the username and email can then be used again.
 */
export default function DeleteAccountScreen() {
  const router = useRouter();
  const { color } = useTheme();
  const settings = useSettingsParent();
  const { t } = useT();
  const { getAccessToken, signOut } = useSessionActions();
  const session = useSession();
  // No password (Google or Apple only): a fresh sign-in, or just the emailed code, takes the password's place.
  const noPassword = session.status === "signedIn" && session.user.hasPassword === false;
  const [phase, setPhase] = useState<Phase>("review");
  const [dialog, setDialog] = useState(false);
  const [password, setPassword] = useState("");
  const [challenge, setChallenge] = useState<{ id: string; sentTo: string }>();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function sendCode() {
    if (!password) {
      setError(t("account.del.enterPassword"));
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      const ch = await accountApi.startDeletion(password, getAccessToken());
      setPassword("");
      setChallenge({ id: ch.challengeId, sentTo: ch.sentTo });
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setPhase("code");
    } catch (e) {
      setError(e instanceof ApiError && e.code === "incorrect_password" ? t("account.del.wrongPassword") : authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function sendCodeWithoutPassword(token?: SocialToken) {
    setBusy(true);
    setError(undefined);
    try {
      const ch = await socialApi.startDeletionSocial(token, getAccessToken());
      setChallenge({ id: ch.challengeId, sentTo: ch.sentTo });
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setPhase("code");
    } catch (e) {
      setError(socialErrorMessage(e, token?.provider ?? "google"));
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (!challenge) return;
    setError(undefined);
    try {
      const ch = await authApi.resendOtp(challenge.id);
      setChallenge({ id: ch.challengeId, sentTo: ch.sentTo });
      setCode("");
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (e) {
      setError(authErrorMessage(e));
    }
  }

  async function deleteAccount() {
    if (!challenge || code.length !== OTP_LENGTH) return;
    setBusy(true);
    setError(undefined);
    try {
      await accountApi.confirmDeletion(challenge.id, code, getAccessToken());
      // Show the done screen first, so the guest log-in prompt never flashes in between.
      setPhase("done");
      await signOut(); // the server already ended every session; this clears the tokens on this device
    } catch (e) {
      setError(
        e instanceof ApiError && e.code === "otp_invalid"
          ? t("auth.otpWrong")
          : authErrorMessage(e),
      );
      setCode("");
    } finally {
      setBusy(false);
    }
  }

  if (phase === "done") {
    return (
      <Screen keyboardInsets header={<AppBar title={t("account.del.doneBar")} action="close" onBack={() => router.replace("/")} />} gap={space[6]}>
        <StepHeader icon="checkCircle" title={t("account.del.doneTitle")}>
          {t("account.del.doneBody")}
        </StepHeader>
        <Button label={t("account.del.backHome")} onPress={() => router.replace("/")} />
      </Screen>
    );
  }

  return (
    <Screen keyboardInsets header={<AppBar title={t("account.deleteAccount")} {...settings} />} gap={space[6]}>
      <SignedInOnly>
        {phase === "review" ? (
          <>
            <StepHeader icon="alert" title={t("account.del.reviewTitle")}>
              {t("account.del.reviewBody")}
            </StepHeader>
            <Card>
              <AppText weight={600}>{t("account.del.whatGoes")}</AppText>
              {whatGoes().map((item) => (
                <View key={item} style={{ flexDirection: "row", gap: space[2], alignItems: "center" }}>
                  <Icon name="close" size={size.iconSm} color={color.danger} />
                  <AppText style={{ flex: 1 }}>{item}</AppText>
                </View>
              ))}
              <AppText variant="xs" tone="textMuted">
                {t("account.del.ratingsStay")}
              </AppText>
            </Card>
            <LiveJobsWarning />
            <Notice tone="info" title={t("account.del.copyFirst")}>
              <TextLink label={t("account.exportMy")} variant="sm" onPress={() => router.push("/account/export")} />
            </Notice>
            <Button label={t("account.del.deleteMy")} variant="danger" onPress={() => setDialog(true)} />
            <DangerDialog
              visible={dialog}
              title={t("account.del.sure")}
              message={t("account.del.sureMsg")}
              confirmLabel={t("account.del.yesContinue")}
              onCancel={() => setDialog(false)}
              onConfirm={() => {
                setDialog(false);
                setPhase("password");
              }}
            />
          </>
        ) : null}

        {phase === "password" && noPassword ? <DeleteProof onStart={sendCodeWithoutPassword} busy={busy} error={error} /> : null}

        {phase === "password" && !noPassword ? (
          <>
            <StepHeader icon="lock" title={t("account.del.confirmYou")}>
              {t("account.del.confirmYouBody")}
            </StepHeader>
            <TextField
              label={t("auth.password")}
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                setError(undefined);
              }}
              secureToggle
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="send"
              onSubmitEditing={sendCode}
              error={error}
              autoFocus
            />
            <Button label={t("common.sendCode")} variant="danger" onPress={sendCode} loading={busy} />
          </>
        ) : null}

        {phase === "code" && challenge ? (
          <>
            <StepHeader icon="shield" title={t("account.del.enterCode")}>
              <AppText tone="textMuted">
                {t("auth.codeSentPre")}<AppText weight={600}>{challenge.sentTo}</AppText>{t("account.del.codePost")}
              </AppText>
            </StepHeader>
            <View style={{ gap: space[3] }}>
              <OtpInput
                value={code}
                onChange={(d) => {
                  setCode(d);
                  if (d) setError(undefined);
                }}
                error={!!error}
                disabled={busy}
                autoFocus
              />
              {error ? (
                <AppText variant="sm" tone="danger" accessibilityRole="alert">
                  {error}
                </AppText>
              ) : null}
            </View>
            {/* No auto-submit here: deleting needs a deliberate tap on the red button. */}
            <Button
              label={t("account.del.deletePerm")}
              variant="danger"
              onPress={deleteAccount}
              loading={busy}
              disabled={code.length !== OTP_LENGTH}
            />
            <View style={{ alignItems: "center" }}>
              {cooldown > 0 ? (
                <AppText variant="sm" tone="textMuted">
                  {t("auth.didntGet", { n: String(cooldown) })}
                </AppText>
              ) : (
                <TextLink label={t("common.sendNewCode")} onPress={resend} />
              )}
            </View>
          </>
        ) : null}
      </SignedInOnly>
    </Screen>
  );
}
