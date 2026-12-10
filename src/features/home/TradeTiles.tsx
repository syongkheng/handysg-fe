import { View } from "react-native";
import { AppText, Icon, PressableCard } from "@/components";
import { TradeIconChip } from "@/features/handyman/TradeIconChip";
import { useT } from "@/i18n";
import { size, space, useTheme } from "@/theme";
import { TRADES, type Trade } from "./trades";

/**
 * The trades, one row-shaped card each, full width and stacked: the icon chip, the name over a
 * one-line blurb, and a chevron (it opens a booking). Every card is the same height, whatever the
 * trade. Pressing one starts a booking.
 */
export function TradeTiles({ onSelect }: { onSelect: (trade: Trade) => void }) {
  return (
    <View style={{ gap: space[3] }}>
      {TRADES.map((trade) => (
        <TradeTile key={trade.id} trade={trade} onPress={() => onSelect(trade)} />
      ))}
    </View>
  );
}

function TradeTile({ trade, onPress }: { trade: Trade; onPress: () => void }) {
  const { color } = useTheme();
  const { t } = useT();
  return (
    <PressableCard
      accessibilityRole="button"
      accessibilityLabel={`${trade.name}. ${trade.blurb}`}
      accessibilityHint={t("home.tileHint", { trade: trade.withArticle })}
      onPress={onPress}
      style={{ flexDirection: "row", alignItems: "center", gap: space[3] }}
    >
      <TradeIconChip trade={trade} />
      <View style={{ flex: 1, gap: space[1] }}>
        <AppText variant="md" weight={600}>
          {trade.name}
        </AppText>
        <AppText variant="xs" tone="textMuted" numberOfLines={1}>
          {trade.blurb}
        </AppText>
      </View>
      <Icon name="chevronRight" size={size.iconSm} color={color.textMuted} />
    </PressableCard>
  );
}
