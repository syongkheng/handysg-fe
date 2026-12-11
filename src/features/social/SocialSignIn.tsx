import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { socialApi, type SocialProvider, type SocialToken } from "@/api/social";
import { AppText, TextLink } from "@/components";
import { Notice } from "@/features/auth/Notice";
import { useT } from "@/i18n";
import { space, useTheme } from "@/theme";
import { anyProvider, useProviders } from "./providers";
import { SocialButton } from "./SocialButton";
import { socialErrorMessage } from "./socialErrors";
import { useSocialResult } from "./useSocialResult";

/**
 * Below the main action of Log in and Sign up: an "or" divider, "Continue with Google" and "Continue with Apple"
 * (only those the API says are on and this device can run), and the line that agreeing is part of continuing.
 * Renders nothing at all when there are none, or when asking the API failed.
 */
export function SocialSignIn() {
  const { color } = useTheme();
  const { t } = useT();
  const router = useRouter();
  const providers = useProviders();
  const handle = useSocialResult();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  if (!anyProvider(providers)) return null;

  async function onToken(token: SocialToken) {
    setBusy(true);
    setError(undefined);
    try {
      await handle(await socialApi.login(token), token.provider);
    } catch (e) {
      setError(socialErrorMessage(e, token.provider));
    } finally {
      setBusy(false);
    }
  }
  const onError = (provider: SocialProvider) => (e: unknown) => setError(socialErrorMessage(e, provider));

  return (
    <View style={{ gap: space[4] }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space[3] }}>
        <View style={{ flex: 1, height: 1, backgroundColor: color.border }} />
        <AppText variant="sm" tone="textMuted">
          {t("social.or")}
        </AppText>
        <View style={{ flex: 1, height: 1, backgroundColor: color.border }} />
      </View>
      {providers.google ? <SocialButton provider="google" onToken={onToken} onError={onError("google")} disabled={busy} /> : null}
      {providers.apple ? <SocialButton provider="apple" onToken={onToken} onError={onError("apple")} disabled={busy} /> : null}
      {error ? <Notice>{error}</Notice> : null}
      <View style={{ gap: space[1], alignItems: "center" }}>
        <AppText variant="xs" tone="textMuted" style={{ textAlign: "center" }}>
          {t("social.consentLead")}
        </AppText>
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space[4] }}>
          <TextLink label={t("account.terms")} variant="sm" onPress={() => router.push("/register/terms")} />
          <TextLink label={t("account.privacy")} variant="sm" onPress={() => router.push("/register/privacy")} />
        </View>
      </View>
    </View>
  );
}
