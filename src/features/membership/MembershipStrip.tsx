import { useRouter } from "expo-router";
import { Pressable, View } from "react-native";
import { AppText, Icon } from "@/components";
import { usePressScale } from "@/components/pressFeedback";
import { useT } from "@/i18n";
import { radius, size, space, useTheme } from "@/theme";
import { tierName } from "./membershipText";
import { frameOf, TierBackdrop } from "./TierBackdrop";
import { TierEmblem } from "./TierEmblem";
import { useMembership } from "./useMembership";

/**
 * Home's one-line strip for a customer: "Silver · 2 more jobs to Gold", in the tier's own card style, a tap opens
 * Membership. The only place outside Profile, Wallet and the page that shows a level, and only to its owner: never on a job
 * card or list. Nothing at all while membership is off, failing, loading or when there is no customer level.
 */
export function MembershipStrip() {
  const { t, tn } = useT();
  const { color } = useTheme();
  const router = useRouter();
  const pressScale = usePressScale();
  const state = useMembership({ quiet: true });
  const side = state.status === "done" ? state.membership?.customer : undefined;
  if (!side) return null;
  const summary = side.next ? tn("membership.strip", side.next.jobsNeeded, { tier: tierName(side.tier, side.role, true), next: tierName(side.next.tier, side.role, true) }) : t("membership.stripTop", { tier: tierName(side.tier, side.role, true) });
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={t("membership.stripA11y", { summary })}
      onPress={() => router.push({ pathname: "/membership", params: { role: "customer" } })}
      style={({ pressed }) => [{ minHeight: size.tapTarget, borderRadius: radius.lg, overflow: "hidden", paddingVertical: space[2], paddingHorizontal: space[4], flexDirection: "row", alignItems: "center", gap: space[3], ...frameOf(color, side.tier, false, side.role) }, pressScale(pressed)]}
    >
      <TierBackdrop tier={side.tier} role={side.role} glowX="8%" glowY="50%" glow={0.12} sheen={false} />
      <TierEmblem tier={side.tier} size={space[6]} role={side.role} />
      <View style={{ flex: 1 }}>
        <AppText variant="sm" weight={600} tone="heroText">
          {summary}
        </AppText>
      </View>
      <Icon name="chevronRight" size={size.iconSm} color={color.heroTextMuted} />
    </Pressable>
  );
}
