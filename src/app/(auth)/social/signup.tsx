import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { ApiError } from "@/api/ApiError";
import { socialApi } from "@/api/social";
import { AppBar, Button, Screen, TextField, TextLink } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { formatDateOfBirth, EMPTY_DATE, isAdult, readDateOfBirth, underAgeMessage } from "@/features/age/dateOfBirth";
import { DateOfBirthField } from "@/features/age/DateOfBirthField";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { EMAIL_PATTERN, USERNAME_PATTERN } from "@/features/auth/passwordRules";
import { StepHeader } from "@/features/auth/StepHeader";
import { useCloseAuthFlow } from "@/features/auth/useCloseAuthFlow";
import { AgreementNotice } from "@/features/legal/AgreementNotice";
import { useSocialDraft } from "@/features/social/SocialDraft";
import { providerName } from "@/features/social/socialErrors";
import { useSocialResult } from "@/features/social/useSocialResult";
import { useT } from "@/i18n";
import { space } from "@/theme";

/** The second tap of a double tap on Continue must not confirm the date. */
const CONFIRM_ARM_MS = 500;

type Problem = { message: string; kind: "other" | "expired" | "underAge" };

/**
 * A new person arriving with Google or Apple: they choose their own username (never made up from the
 * provider's account), give their date of birth and agree to the Terms and privacy policy; Apple's hidden
 * email also needs an email, which is then verified with the usual code. Under 18 nothing is stored. A
 * "link to an account I already have" path is always offered, whether or not such an account exists.
 */
export default function SocialSignUpScreen() {
  const router = useRouter();
  const { t } = useT();
  const close = useCloseAuthFlow();
  const { draft, set } = useSocialDraft();
  const handle = useSocialResult();

  const [username, setUsername] = useState("");
  const [dob, setDob] = useState(EMPTY_DATE);
  const [email, setEmail] = useState("");
  const [tried, setTried] = useState(false);
  const [taken, setTaken] = useState<string>();
  const [takenEmail, setTakenEmail] = useState<string>();
  const [confirming, setConfirming] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem>();
  const [linkHint, setLinkHint] = useState(false);

  if (problem && problem.kind !== "other") {
    return (
      <Screen header={<AppBar title={t("common.createAccount")} action="close" onBack={close} />} gap={space[6]}>
        <Notice title={t("social.signup.cantCreate")}>{problem.message}</Notice>
        <Button label={problem.kind === "expired" ? t("social.signup.startAgain") : t("auth.goToLogin")} onPress={() => router.dismissTo("/login")} />
      </Screen>
    );
  }

  if (!draft) {
    return (
      <Screen header={<AppBar title={t("common.createAccount")} parent={t("common.logIn")} />}>
        <Notice tone="info">{t("social.signup.expired")}</Notice>
        <Button label={t("auth.goToLogin")} onPress={() => router.replace("/login")} />
      </Screen>
    );
  }

  const name = username.trim();
  const mail = email.trim().toLowerCase();
  const read = readDateOfBirth(dob);
  const underAge = !!read.iso && !isAdult(read.iso);
  const mailValid = EMAIL_PATTERN.test(mail) && mail.length <= 254;
  const usernameError = taken === name ? t("auth.usernameTaken", { username: name }) : tried && !USERNAME_PATTERN.test(name) ? t("auth.usernameRules") : undefined;
  const dobError = tried ? (read.error ?? (underAge ? underAgeMessage() : undefined)) : undefined;
  const emailError = takenEmail === mail ? t("auth.emailTaken") : tried && draft.emailRequired && !mailValid ? t("auth.emailInvalid") : undefined;

  function onContinue() {
    setTried(true);
    setProblem(undefined);
    if (!USERNAME_PATTERN.test(name) || taken === name || !read.iso || underAge || (draft?.emailRequired && (!mailValid || takenEmail === mail))) return;
    setConfirming(read.iso);
  }

  async function create(dateOfBirth: string) {
    if (!draft) return;
    setConfirming(undefined);
    setLinkHint(false);
    setBusy(true);
    try {
      const result = await socialApi.register({
        signupToken: draft.signupToken,
        username: name,
        dateOfBirth,
        acceptTerms: true,
        ...(draft.emailRequired ? { email: mail } : {}),
      });
      // The email belongs to an account: keep this form and the same token, and point at linking (never say who).
      if (result.status === "needs_signup") setLinkHint(true);
      else await handle(result, draft.provider, true);
    } catch (e) {
      if (e instanceof ApiError && e.code === "username_taken") setTaken(name);
      else if (e instanceof ApiError && e.code === "email_already_registered") setTakenEmail(mail);
      else if (e instanceof ApiError && e.code === "under_age") {
        // Nothing was stored and the sign-up is used up: there is nothing to retry with.
        set(null);
        setProblem({ message: underAgeMessage(), kind: "underAge" });
      } else if (e instanceof ApiError && e.code === "social_signup_invalid") {
        set(null);
        setProblem({ message: t("social.signup.expired"), kind: "expired" });
      } else if (e instanceof ApiError && e.fieldName === "dateOfBirth") setProblem({ message: t("auth.checkDob"), kind: "other" });
      else setProblem({ message: authErrorMessage(e), kind: "other" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen keyboardInsets header={<AppBar title={t("common.createAccount")} parent={t("common.logIn")} />} gap={space[6]}>
      <StepHeader icon="profile" title={t("social.signup.title")} lines={[t("social.signup.line1"), t("social.signup.line2")]} />

      <TextField
        label={t("auth.username")}
        value={username}
        onChangeText={(v) => {
          setUsername(v);
          setProblem(undefined);
        }}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username-new"
        textContentType="username"
        maxLength={30}
        error={usernameError}
        autoFocus
      />

      <DateOfBirthField
        value={dob}
        onChange={(v) => {
          setTried(false);
          setDob(v);
        }}
        error={dobError}
      />

      {draft.emailRequired ? (
        <View style={{ gap: space[3] }}>
          <StepHeader icon="mail" title={t("social.signup.emailTitle")}>
            {t("social.signup.emailBody", { provider: providerName(draft.provider) })}
          </StepHeader>
          <TextField
            label={t("auth.email")}
            // i18n-ok
            placeholder="name@example.com"
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              setProblem(undefined);
            }}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            maxLength={254}
            error={emailError}
          />
        </View>
      ) : null}

      {linkHint ? <Notice tone="info">{t("social.signup.mayHave")}</Notice> : null}
      {problem ? <Notice title={t("social.signup.cantCreate")}>{problem.message}</Notice> : null}

      <View style={{ gap: space[4] }}>
        <AgreementNotice doing="continuing" onTerms={() => router.push("/register/terms")} onPrivacy={() => router.push("/register/privacy")} />
        <Button label={t("common.createAccount")} onPress={onContinue} loading={busy} />
      </View>

      <View style={{ gap: space[1], alignItems: "center" }}>
        <TextLink label={t("social.signup.link")} onPress={() => router.push("/social/link")} disabled={busy} />
      </View>

      {confirming ? (
        <DangerDialog
          visible
          tone="primary"
          armDelayMs={CONFIRM_ARM_MS}
          title={t("account.justChecking")}
          message={t("account.dobConfirmMsg", { date: formatDateOfBirth(confirming) })}
          confirmLabel={t("account.dobYes")}
          cancelLabel={t("account.dobChange")}
          onConfirm={() => void create(confirming)}
          onCancel={() => setConfirming(undefined)}
        />
      ) : null}
    </Screen>
  );
}
