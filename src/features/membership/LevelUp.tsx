import { useEffect, useState } from "react";
import { Animated, View } from "react-native";
import type { MemberRole, MembershipNotice, MembershipNotices, MembershipSide, Tier } from "@/api/membership";
import { AppText, Button } from "@/components";
import { useT } from "@/i18n";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { radius, space, useTheme } from "@/theme";
import { levelText, tierName } from "./membershipText";
import { frameOf, TierBackdrop } from "./TierBackdrop";
import { TierEmblem } from "./TierEmblem";

/** Notices already celebrated in this app session (memory only), so closing and reopening the page never replays one. */
const celebrated = new Set<string>();
export const forgetCelebrations = () => celebrated.clear();

/**
 * The newest "level went up" notice that is still new, is for a level the person still holds, and hasn't been celebrated.
 * Read-state comes from the notice itself: the page marks them read as it opens, so it can only be new once.
 */
export function levelUpFor(notices: MembershipNotices | null | undefined, sides: Pick<MembershipSide, "role" | "tier">[], seen: ReadonlySet<string> = celebrated): MembershipNotice | undefined {
  return notices?.items.find((n) => n.type === "TIER_UP" && !n.read && !seen.has(n.id) && sides.some((s) => s.role === n.role && s.tier === n.tier));
}

/** Holds the celebration shown for this open of the page: once chosen it stays until dismissed, even after the notice reads as seen. */
export function useLevelUp(notices: MembershipNotices | null | undefined, sides: Pick<MembershipSide, "role" | "tier">[]) {
  const [shown, setShown] = useState<MembershipNotice>();
  const next = shown ? undefined : levelUpFor(notices, sides);
  if (next) {
    // Chosen once, during render: it is remembered at once, so no later render can pick it again.
    celebrated.add(next.id);
    setShown(next);
  }
  return { notice: shown, dismiss: () => setShown(undefined) };
}

/**
 * One-time celebration when a level went up: the new emblem grows into place over a glow, with the plain words "You
 * reached Gold". Calm (one ease, no flashing, no confetti) and still under reduced motion. Dismissed with "Got it".
 */
export function LevelUpCard({ tier, role, onDone }: { tier: Tier; role: MemberRole; onDone: () => void }) {
  const { t } = useT();
  const { color } = useTheme();
  const reduced = useReducedMotion();
  const [grow] = useState(() => new Animated.Value(reduced ? 1 : 0));
  useEffect(() => {
    if (reduced) {
      grow.setValue(1);
      return;
    }
    const run = Animated.spring(grow, { toValue: 1, friction: 6, tension: 60, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [reduced, grow]);
  return (
    <View
      accessibilityRole="alert"
      style={{ borderRadius: radius.lg, overflow: "hidden", padding: space[5], gap: space[3], alignItems: "center", ...frameOf(color, tier, false, role) }}
    >
      <TierBackdrop tier={tier} role={role} glowY="35%" />
      <Animated.View style={{ opacity: grow, transform: [{ scale: grow.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }}>
        <TierEmblem tier={tier} size={112} role={role} />
      </Animated.View>
      <View style={{ alignItems: "center" }}>
        <AppText variant="2xl" weight={700} tone="heroText" accessibilityLabel={t("membership.levelUp.a11y", { tier: tierName(tier, role), role: t(`membership.role.${role}`) })}>
          {t("membership.levelUp.title", { tier: tierName(tier, role) })}
        </AppText>
        <AppText variant="sm" tone="heroTextMuted">
          {levelText(tier)}
        </AppText>
      </View>
      <Button label={t("membership.levelUp.ok")} variant="secondary" onPress={onDone} />
    </View>
  );
}
