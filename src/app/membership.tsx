import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import type { MembershipSide } from "@/api/membership";
import { AppBar, AppText, Button, Screen, SkeletonList } from "@/components";
import { SignedInOnly } from "@/features/account/SignedInOnly";
import { Notice } from "@/features/auth/Notice";
import { MembershipNotices } from "@/features/membership/MembershipNotices";
import { RoleSection } from "@/features/membership/RoleSection";
import { useMembership } from "@/features/membership/useMembership";
import { useT } from "@/i18n";
import { space } from "@/theme";

/**
 * Membership (Profile > Membership, Wallet for a handyman): the level, progress, the ladder and the planned benefits. A
 * person with both roles sees two separate sections. It is only reached from a card, which exists only while the server has
 * membership on; opened another way with it off, the page says so plainly.
 */
export default function MembershipScreen() {
  const { t } = useT();
  return (
    <Screen header={<AppBar title={t("membership.title")} parent={t("nav.profile")} fallbackHref="/profile" />} gap={space[6]}>
      <SignedInOnly reason="see your membership">
        <Membership />
      </SignedInOnly>
    </Screen>
  );
}

function Membership() {
  const { t } = useT();
  const { role } = useLocalSearchParams<{ role?: string }>();
  const state = useMembership();
  if (state.status === "loading") return <SkeletonList label={t("membership.loading")} count={2} />;
  if (state.status === "error") {
    return (
      <>
        <Notice title={t("membership.cantLoad")}>{state.message}</Notice>
        <Button label={t("common.tryAgain")} variant="secondary" onPress={state.reload} />
      </>
    );
  }
  if (!state.membership) return <AppText tone="textMuted">{t("membership.off")}</AppText>;
  const { customer, handyman } = state.membership;
  // The card you came from decides which side leads; the other side, if you have one, follows.
  const sides = [customer, handyman].filter((s): s is MembershipSide => !!s);
  const ordered = role === "handyman" ? [...sides].sort((a) => (a.role === "HANDYMAN" ? -1 : 1)) : sides;
  return (
    <>
      {ordered.map((side) => (
        <RoleSection key={side.role} side={side} />
      ))}
      <MembershipNotices />
      <View>
        <AppText variant="sm" tone="textMuted">
          {t("membership.private")}
        </AppText>
      </View>
    </>
  );
}
