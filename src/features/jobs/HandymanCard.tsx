import { View } from "react-native";
import type { JobHandyman } from "@/api/jobs";
import { AppText, Card, Icon } from "@/components";
import { useT } from "@/i18n";
import { radius, size, space, useTheme } from "@/theme";
import { handymanName, tradeName } from "./jobFormat";
import { RatingLine } from "./RatingLine";

/** "Samuel Tan" → "ST". */
export function initials(name: string): string {
  return name
    .trim()
    .split(/[\s_.-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => [...word][0].toUpperCase())
    .join("");
}

/**
 * Design system "Technician card": who accepted the job. Plumbers and electricians show their
 * licence; a locksmith has none and is never called licensed.
 */
export function HandymanCard({ handyman }: { handyman: JobHandyman }) {
  const { color } = useTheme();
  const { t, tn } = useT();
  const name = handymanName(handyman);
  const deleted = !handyman.fullName && !handyman.username;
  const trade = tradeName(handyman.trade);
  const licensed = handyman.licenceType !== "NONE";
  const done = handyman.jobsCompleted;
  return (
    <Card style={{ flexDirection: "row" }}>
      <View style={{ width: size.avatarSize, height: size.avatarSize, borderRadius: radius.full, backgroundColor: color.border, alignItems: "center", justifyContent: "center" }}>
        {deleted ? (
          <Icon name="profile" color={color.text} />
        ) : (
          <AppText variant="lg" weight={600} maxFontSizeMultiplier={1.4}>
            {initials(name)}
          </AppText>
        )}
      </View>
      <View style={{ flex: 1, gap: space[1] }}>
        <AppText variant="md" weight={600}>
          {name}
        </AppText>
        {handyman.rating ? <RatingLine rating={handyman.rating} who={trade} /> : null}
        {licensed ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: space[1] }}>
            <Icon name="shield" size={size.iconSm} color={color.success} />
            <AppText variant="xs" weight={600} tone="success" style={{ flex: 1 }}>
              {t("panel.hcard.licensed", { type: handyman.licenceType, trade: trade.toLowerCase() })}
            </AppText>
          </View>
        ) : (
          <AppText variant="xs" tone="textMuted">
            {trade}
          </AppText>
        )}
        {handyman.licenceNo ? (
          <AppText variant="xs" tone="textMuted">{t("panel.hcard.licenceNo", { no: handyman.licenceNo })}</AppText>
        ) : null}
        {handyman.fullName && !handyman.nameChecked ? (
          <AppText variant="xs" tone="textMuted">
            {t("panel.hcard.nameNotChecked")}
          </AppText>
        ) : null}
        {handyman.fullName && handyman.username ? <AppText variant="xs" tone="textMuted">{t("panel.hcard.username", { name: handyman.username })}</AppText> : null}
        {done > 0 ? <AppText variant="xs" tone="textMuted">{tn("panel.hcard.jobsDone", done)}</AppText> : null}
      </View>
    </Card>
  );
}
