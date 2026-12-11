import { useState } from "react";
import { Pressable } from "react-native";
import { StatusPill, type IconName, type PillTone } from "@/components";
import type { Trade } from "@/features/home/trades";
import { useT } from "@/i18n";
import { size, useTheme } from "@/theme";
import { APPLICATION_STATUS, SUSPENDED_STATUS } from "./applicationStatus";

/**
 * Design system "Approved trade badge": a green pill (the same in light and dark) naming a trade the user is approved for,
 * which opens its details.
 */
export function ApprovedTradeBadge({ trade, onPress }: { trade: Trade; onPress: () => void }) {
  const { t } = useT();
  const status = APPLICATION_STATUS.APPROVED;
  return <ProfileBadge label={trade.name} tone="approved" icon={status.icon} accessibilityLabel={t("handyman.badge.label", { trade: trade.name, status: status.label.toLowerCase() })} onPress={onPress} />;
}

/** Takes the badges' place while staff have suspended the handyman profile. Opens the reason. */
export function SuspendedBadge({ onPress }: { onPress: () => void }) {
  const { t } = useT();
  return <ProfileBadge label={t("handyman.badge.suspended")} tone={SUSPENDED_STATUS.tone} icon={SUSPENDED_STATUS.icon} accessibilityLabel={t("handyman.badge.suspended")} onPress={onPress} />;
}

/**
 * A pill under the name that's also a button. It looks small, but the button around it is a real
 * 44px box (not hitSlop, which the web ignores and which would let neighbours' targets overlap).
 */
function ProfileBadge({ label, tone, icon, accessibilityLabel, onPress }: { label: string; tone: PillTone; icon: IconName; accessibilityLabel: string; onPress: () => void }) {
  const { color } = useTheme();
  const { t } = useT();
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={t("handyman.badge.hint")}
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
        label={label}
        tone={tone}
        icon={icon}
        style={focused ? { outlineStyle: "solid", outlineWidth: 3, outlineColor: color.focusRing, outlineOffset: 0 } : undefined}
      />
    </Pressable>
  );
}
