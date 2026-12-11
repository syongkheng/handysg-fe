import { View } from "react-native";
import type { Favourite } from "@/api/favourites";
import { AppText, Button, Card } from "@/components";
import { useT } from "@/i18n";
import { space } from "@/theme";
import { tradeName } from "@/features/jobs/jobFormat";
import { favouriteRating, favouriteTrades } from "./favouriteText";

/**
 * One saved handyman: username, trade(s), rating (average and count only, "New" with none), a "Book again" button per trade
 * and a quiet "Remove". No full name, licence number or history: the server doesn't send them.
 */
export function FavouriteRow({ favourite: f, busy, locked = false, onBook, onRemove }: { favourite: Favourite; busy: boolean; locked?: boolean; onBook: (trade: Favourite["trades"][number]) => void; onRemove: () => void }) {
  const { t } = useT();
  return (
    <Card>
      <View style={{ gap: space[1] }}>
        <AppText variant="md" weight={600}>
          {f.username}
        </AppText>
        {f.trades.length ? <AppText tone="textMuted">{favouriteTrades(f)}</AppText> : null}
        <AppText variant="sm" tone="textMuted">
          {favouriteRating(f)}
        </AppText>
      </View>
      <View style={{ gap: space[2] }}>
        {f.trades.map((trade) => (
          <Button
            key={trade}
            label={f.trades.length > 1 ? t("favs.bookAgainTrade", { trade: tradeName(trade) }) : t("favs.bookAgain")}
            accessibilityLabel={t("favs.bookAgainTradeA11y", { name: f.username, trade: tradeName(trade) })}
            variant="secondary"
            height="compact"
            onPress={() => onBook(trade)}
            disabled={busy || locked}
          />
        ))}
        <Button label={t("favs.remove")} accessibilityLabel={t("favs.removeA11y", { name: f.username })} variant="secondary" height="compact" onPress={onRemove} disabled={busy || locked} loading={busy} />
      </View>
    </Card>
  );
}
