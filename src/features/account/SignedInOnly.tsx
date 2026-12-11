import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { useSession } from "@/auth/SessionProvider";
import { reasonText } from "@/auth/reasonText";
import { AppText, Button } from "@/components";
import { useT } from "@/i18n";

/**
 * Pages that need a signed-in user; a guest (deep link, or signed out) gets a log-in prompt instead.
 * `reason` finishes "Log in to …" (defaults to the account-data wording).
 */
export function SignedInOnly({ children, reason }: { children: ReactNode; reason?: string }) {
  const session = useSession();
  const router = useRouter();
  const { t } = useT();
  if (session.status === "signedIn") return <>{children}</>;
  return (
    <>
      {/* i18n-ok */}
      <AppText tone="textMuted">{t("auth.logInToPrompt", { reason: reasonText(reason ?? "manage your account data") })}</AppText>
      {/* i18n-ok */}
      <Button label={t("common.logIn")} onPress={() => router.push({ pathname: "/login", params: { reason: reason ?? "manage your account and addresses" } })} />
    </>
  );
}
