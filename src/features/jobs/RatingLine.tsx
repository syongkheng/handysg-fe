import { View } from "react-native";
import type { Rating } from "@/api/jobs";
import { AppText, Icon } from "@/components";
import { size, space, useTheme } from "@/theme";

/** "4.8 · 12 ratings", or "No ratings yet". */
export function ratingText({ average, count }: Rating): string {
  return average === null || count === 0 ? "No ratings yet" : `${average.toFixed(1)} · ${count} ${count === 1 ? "rating" : "ratings"}`;
}

/** How someone has been rated, in one small line under them. */
export function RatingLine({ rating, who }: { rating: Rating; /** "Customer", for the spoken label. */ who: string }) {
  const { color } = useTheme();
  const rated = rating.average !== null && rating.count > 0;
  const spoken = rated ? `${who} rated ${rating.average!.toFixed(1)} out of 5, from ${rating.count} ${rating.count === 1 ? "rating" : "ratings"}` : `${who}: no ratings yet`;
  return (
    <View accessible accessibilityLabel={spoken} style={{ flexDirection: "row", alignItems: "center", gap: space[1] }}>
      {rated ? <Icon name="star" filled size={size.iconXs} color={color.primary} /> : null}
      <AppText variant="xs" tone="textMuted" style={{ flexShrink: 1 }}>
        {ratingText(rating)}
      </AppText>
    </View>
  );
}
