import { View } from "react-native";
import { Icon } from "@/components";
import type { Trade } from "@/features/home/trades";
import { radius, size, useTheme } from "@/theme";

/**
 * The trade's icon in its category colours: a `size.chip` (40px) chip, as on the job card, the trade
 * tile and the available-job card. `muted` greys it (a cancelled job); with no trade it shows a tool.
 * Decorative.
 */
export function TradeIconChip({ trade, muted = false }: { trade?: Trade; muted?: boolean }) {
  const { color } = useTheme();
  const plain = muted || !trade;
  return (
    <View
      style={{
        width: size.chip,
        height: size.chip,
        borderRadius: radius.md,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: plain ? color.surfaceMuted : color[trade.chip],
      }}
    >
      <Icon name={trade?.icon ?? "tool"} size={size.iconMd} color={plain ? color.textMuted : color[trade.glyph]} />
    </View>
  );
}
