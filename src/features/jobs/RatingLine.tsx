import { View } from "react-native";
import type { Rating } from "@/api/jobs";
import { AppText, Icon } from "@/components";
import { t, tn, useT } from "@/i18n";
import { size, space, useTheme } from "@/theme";

/** "4.8 · 12 ratings", or "No ratings yet". */
export function ratingText({ average, count }: Rating): string {
  return average === null || count === 0 ? t("panel.rating.none") : tn("panel.rating.line", count, { avg: average.toFixed(1) });
}

/** How someone has been rated, in one small line under them. */
export function RatingLine({ rating, who }: { rating: Rating; /** "Customer", for the spoken label. */ who: string }) {
  const { color } = useTheme();
  useT();
  const rated = rating.average !== null && rating.count > 0;
  const spoken = rated ? tn("panel.rating.spoken", rating.count, { who, avg: rating.average!.toFixed(1) }) : t("panel.rating.spokenNone", { who });
  return (
    <View accessible accessibilityLabel={spoken} style={{ flexDirection: "row", alignItems: "center", gap: space[1] }}>
      {rated ? <Icon name="star" filled size={size.iconXs} color={color.primary} /> : null}
      <AppText variant="xs" tone="textMuted" style={{ flexShrink: 1 }}>
        {ratingText(rating)}
      </AppText>
    </View>
  );
}
