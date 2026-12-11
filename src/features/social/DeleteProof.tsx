import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { socialApi, type SocialProvider, type SocialToken } from "@/api/social";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppText, Button, TextLink } from "@/components";
import { Notice } from "@/features/auth/Notice";
import { StepHeader } from "@/features/auth/StepHeader";
import { useT } from "@/i18n";
import { space } from "@/theme";
import { PROVIDERS, useProviderState } from "./providers";
import { SocialButton } from "./SocialButton";
import { providerName, socialErrorMessage } from "./socialErrors";

/**
 * The "confirm it's you" step of deleting an account that has no password. With Google and Apple sign-in on,
 * a fresh sign-in of a linked account proves it; with it switched off the emailed code that follows is the proof.
 * If sign-in is on but this device can't run the linked one, the way out is to set a password first.
 */
export function DeleteProof({ onStart, busy, error }: { onStart: (token?: SocialToken) => void | Promise<void>; busy: boolean; error?: string }) {
  const { t } = useT();
  const router = useRouter();
  const { getAccessToken } = useSessionActions();
  const state = useProviderState();
  const [linked, setLinked] = useState<SocialProvider[]>();
  const [problem, setProblem] = useState<string>();
  const socialOn = state.server.google || state.server.apple;

  useEffect(() => {
    let live = true;
    socialApi
      .identities(getAccessToken())
      .then((r) => live && setLinked(r.identities.map((i) => i.provider)))
      .catch(() => live && setLinked([]));
    return () => {
      live = false;
    };
  }, [getAccessToken]);

  const usable = PROVIDERS.filter((p) => linked?.includes(p) && state.usable[p]);

  return (
    <>
      <StepHeader icon="lock" title={t("social.del.confirmTitle")}>
        {socialOn ? (usable.length ? t("social.del.confirmBody", { provider: usable.map(providerName).join(" / ") }) : t("social.del.cantHere")) : t("social.del.codeOnly")}
      </StepHeader>
      <View style={{ gap: space[4] }}>
        {!socialOn ? <Button label={t("common.sendCode")} variant="danger" onPress={() => void onStart(undefined)} loading={busy} /> : null}
        {socialOn && linked
          ? usable.map((p) => <SocialButton key={p} provider={p} disabled={busy} onToken={(token) => onStart(token)} onError={(e) => setProblem(socialErrorMessage(e, p))} />)
          : null}
        {socialOn && linked && !usable.length ? <TextLink label={t("social.methods.setPassword")} onPress={() => router.push("/account/password")} /> : null}
        {error || problem ? <Notice>{error ?? problem}</Notice> : null}
        {socialOn && usable.length ? (
          <AppText variant="sm" tone="textMuted">
            {t("social.del.codeOnly")}
          </AppText>
        ) : null}
      </View>
    </>
  );
}
