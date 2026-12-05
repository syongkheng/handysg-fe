import { View } from "react-native";
import { Icon } from "@/components";
import type { Trade } from "@/features/home/trades";
import { radius, size, space, useTheme } from "@/theme";

/** The trade's icon in its category colours: a 40px chip, as on the job card. Decorative. */
export function TradeIconChip({ trade }: { trade: Trade }) {
  const { color } = useTheme();
  return (
    <View style={{ width: space[10], height: space[10], borderRadius: radius.md, alignItems: "center", justifyContent: "center", backgroundColor: color[trade.chip] }}>
      <Icon name={trade.icon} size={size.iconMd} color={color[trade.glyph]} />
    </View>
  );
}
