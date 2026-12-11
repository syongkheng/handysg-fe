import { useRouter } from "expo-router";
import { AppBar, AppText, Button, Screen } from "@/components";
import { useT } from "@/i18n";

/** A sign-up step opened without what the earlier ones gather (deep link, or the app was reloaded mid-flow). */
export function StartAtLogin() {
  const router = useRouter();
  const { t } = useT();
  return (
    <Screen header={<AppBar title={t("common.createAccount")} parent={t("common.logIn")} />}>
      <AppText tone="textMuted">{t("auth.startAtLogin")}</AppText>
      <Button label={t("auth.goToLogin")} onPress={() => router.replace("/login")} />
    </Screen>
  );
}
