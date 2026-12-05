import { Pressable, View } from "react-native";
import { AppText, Icon, StatusPill } from "@/components";
import type { Trade } from "@/features/home/trades";
import { radius, size, space, useTheme } from "@/theme";
import { APPLICATION_STATUS } from "./applicationStatus";
import { TradeIconChip } from "./TradeIconChip";

/** Design system "Approved trade card": a trade the user is approved for. The whole card opens its details. */
export function ApprovedTradeCard({ trade, onPress }: { trade: Trade; onPress: () => void }) {
  const { color } = useTheme();
  const status = APPLICATION_STATUS.APPROVED;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${trade.name}, ${status.label}`}
      accessibilityHint="Opens the details"
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: size.tapTarget,
        flexDirection: "row",
        alignItems: "center",
        gap: space[3],
        padding: space[4],
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: color.border,
        backgroundColor: pressed ? color.surfaceMuted : color.surface,
      })}
    >
      <TradeIconChip trade={trade} />
      <View style={{ flex: 1, gap: space[1] }}>
        <AppText variant="md" weight={600}>
          {trade.name}
        </AppText>
        <StatusPill label={status.label} tone={status.tone} icon={status.icon} />
      </View>
      <Icon name="chevronRight" size={size.iconMd} color={color.textMuted} />
    </Pressable>
  );
}
