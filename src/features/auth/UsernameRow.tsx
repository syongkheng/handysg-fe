import { View } from "react-native";
import { AppText, Card, TextLink } from "@/components";
import { useT } from "@/i18n";
import { space } from "@/theme";

/** The username being used, read-only, with a "Change" link (log-in password step, sign-up step 1). */
export function UsernameRow({ username, onChange }: { username: string; onChange: () => void }) {
  const { t } = useT();
  return (
    <Card style={{ flexDirection: "row", alignItems: "center", paddingVertical: space[1] }}>
      <View style={{ flex: 1 }}>
        <AppText variant="xs" tone="textMuted">
          {t("auth.username")}
        </AppText>
        <AppText variant="md">{username}</AppText>
      </View>
      <TextLink label={t("common.change")} accessibilityLabel={t("auth.changeUsername")} onPress={onChange} />
    </Card>
  );
}
