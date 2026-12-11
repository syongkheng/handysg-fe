import { Link } from "expo-router";
import { AppBar, AppText, Screen } from "@/components";
import { useT } from "@/i18n";

export default function NotFoundScreen() {
  const { t } = useT();
  return (
    <Screen header={<AppBar title={t("app.notFoundTitle")} />}>
      <AppText variant="xl">{t("app.notFoundBody")}</AppText>
      <Link href="/" accessibilityRole="link">
        <AppText tone="link" weight={600}>
          {t("app.goHome")}
        </AppText>
      </Link>
    </Screen>
  );
}
