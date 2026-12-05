import { useState } from "react";
import { Pressable } from "react-native";
import { StatusPill } from "@/components";
import type { Trade } from "@/features/home/trades";
import { size, useTheme } from "@/theme";
import { APPLICATION_STATUS } from "./applicationStatus";

/**
 * Design system "Approved trade badge": a green pill (the same in light and dark) naming a trade the user is approved for,
 * which opens its details. It looks small, but the button around it is a real 44px box (not
 * hitSlop, which the web ignores and which would let neighbours' targets overlap).
 */
export function ApprovedTradeBadge({ trade, onPress }: { trade: Trade; onPress: () => void }) {
  const { color } = useTheme();
  const [focused, setFocused] = useState(false);
  const status = APPLICATION_STATUS.APPROVED;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${trade.name}, ${status.label.toLowerCase()}`}
      accessibilityHint="Opens the details"
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => ({
        minHeight: size.tapTarget,
        minWidth: size.tapTarget,
        maxWidth: "100%",
        justifyContent: "center",
        opacity: pressed ? 0.6 : 1,
        // The focus ring goes round the pill, not this larger box.
        outlineWidth: 0,
      })}
    >
      <StatusPill
        label={trade.name}
        tone="approved"
        icon={status.icon}
        style={focused ? { outlineStyle: "solid", outlineWidth: 3, outlineColor: color.focusRing, outlineOffset: 0 } : undefined}
      />
    </Pressable>
  );
}
