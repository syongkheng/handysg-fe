import { View } from "react-native";
import type { SupportOptions } from "@/api/support";
import { AppText, Card, Icon } from "@/components";
import { useT } from "@/i18n";
import { size, space, useTheme } from "@/theme";

/**
 * The fixed wording on a new request: what not to write, and the reply aim. The aim is an aim, never a promise, and the
 * number comes from the server. Nothing here mentions a level, a tier or any kind of priority.
 */
export function SupportNotes({ options }: { options: SupportOptions }) {
  const { t, tn } = useT();
  const { color } = useTheme();
  const days = Number.isFinite(options.aimWorkingDays) && options.aimWorkingDays > 0 ? options.aimWorkingDays : 0;
  return (
    <Card>
      <View style={{ flexDirection: "row", gap: space[2], alignItems: "flex-start" }}>
        <Icon name="shield" size={size.iconMd} color={color.textMuted} />
        <AppText style={{ flex: 1 }}>{t("support.warning")}</AppText>
      </View>
      {days ? (
        <AppText variant="sm" tone="textMuted">
          {tn("support.aim", days)}
        </AppText>
      ) : null}
    </Card>
  );
}
