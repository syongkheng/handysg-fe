import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { View } from "react-native";
import { useSession } from "@/auth/SessionProvider";
import { useRequireAuth } from "@/auth/useRequireAuth";
import { TRADES } from "@/features/home/trades";
import { useT } from "@/i18n";
import { LinkRow } from "@/features/settings/LinkRow";
import { SettingsGroup } from "@/features/settings/SettingsGroup";
import { space } from "@/theme";
import { APPLICATION_STATUS } from "./applicationStatus";
import { openTrades } from "./applyRules";
import { ApprovedTradeBadge, SuspendedBadge } from "./ApprovedTradeBadge";
import { licenceRows } from "./tradeLicences";
import { useHandymanApplications } from "./useHandymanApplications";

/**
 * Profile's handyman section. Each approved trade gets a badge that opens its details. Below, the way
 * into /handyman: guests are invited to apply and sent to log in first; customers see the invitation,
 * a row per application that isn't approved, or, with only approvals, a way to apply for another
 * trade while one is open. Other account types see nothing.
 */
export function HandymanProfileRows() {
  const session = useSession();
  const router = useRouter();
  const { t } = useT();
  const requireAuth = useRequireAuth();
  const state = useHandymanApplications();
  if (session.status === "signedIn" && session.user.type !== "CUSTOMER") return null;

  const open = () => requireAuth("apply to be a handyman", () => router.push("/handyman")); // i18n-ok
  const applications = state.status === "done" ? state.applications : [];
  // One entry per licence: a renewal row never turns an approved trade into a pending one.
  const inOrder = TRADES.flatMap((trade) => licenceRows(applications).filter((a) => a.trade === trade.id).map((a) => ({ trade, status: a.status })));
  const suspended = applications.some((a) => a.suspended);
  const approved = inOrder.filter((a) => a.status === "APPROVED");
  const others = inOrder.filter((a) => a.status !== "APPROVED");

  let rows: ReactNode;
  // One badge says it all, and opens the reason.
  if (suspended) {
    rows = null;
  } else if (others.length > 0) {
    rows = others.map(({ trade, status }) => <LinkRow key={trade.id} label={t("handyman.rows.application", { trade: trade.name })} value={APPLICATION_STATUS[status].label} onPress={open} />);
  } else if (approved.length > 0) {
    rows = openTrades(applications).length > 0 ? <LinkRow label={t("handyman.rows.another")} onPress={open} /> : null;
  } else if (session.status === "guest" || state.status === "done") {
    // Invite only when we know there's no application: never while loading, or after a failed load.
    rows = <LinkRow label={t("handyman.rows.applyTo")} onPress={open} />;
  } else {
    rows = <LinkRow label={t("handyman.rows.handymanApp")} value={state.status === "error" ? t("handyman.rows.cantLoad") : undefined} onPress={open} />;
  }

  return (
    <>
      {suspended ? (
        <View style={{ flexDirection: "row", marginVertical: -space[2] }}>
          <SuspendedBadge onPress={open} />
        </View>
      ) : approved.length > 0 ? (
        // No row gap: each badge's 44px box already spaces wrapped lines. The negative margin takes
        // back some of that invisible padding, so the badges sit close under the name.
        <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: space[2], marginVertical: -space[2] }}>
          {approved.map(({ trade }) => (
            <ApprovedTradeBadge key={trade.id} trade={trade} onPress={() => router.push({ pathname: "/handyman/[trade]", params: { trade: trade.id.toLowerCase() } })} />
          ))}
        </View>
      ) : null}
      {rows ? <SettingsGroup title={t("handyman.rows.group")}>{rows}</SettingsGroup> : null}
    </>
  );
}
