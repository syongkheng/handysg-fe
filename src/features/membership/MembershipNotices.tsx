import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";
import { membershipApi, type MembershipNotice, type MembershipNotices as Notices } from "@/api/membership";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppText, Card, Section } from "@/components";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { useSignalRefresh } from "@/features/events/EventsContext";
import { isMembershipSignal } from "@/features/events/eventStream";
import { formatWhen } from "@/features/jobs/jobFormat";
import { t as tr, useT } from "@/i18n";
import { radius, space, useTheme } from "@/theme";
import { roleLabel, tierName } from "./membershipText";

/** What a notice says, from its type and tier only. A type this app doesn't know says the level changed. */
export function noticeText(n: Pick<MembershipNotice, "type" | "tier">): string {
  switch (n.type) {
    case "TIER_UP":
      return tr("membership.notice.up", { tier: tierName(n.tier) });
    case "TIER_DOWN":
      return tr("membership.notice.down", { tier: tierName(n.tier) });
    case "TIER_DOWN_WARNING_30":
      return tr("membership.notice.warn30");
    case "TIER_DOWN_WARNING_7":
      return tr("membership.notice.warn7");
    default:
      return tr("membership.notice.other");
  }
}

/**
 * The membership updates, newest first, on the Membership page. Opening the page marks them read; the ones that were new
 * stay marked "New" while it is open. Nothing shows when the server has membership off or there is nothing to say yet
 * beyond the plain line. A refresh that fails keeps what was shown.
 */
export function MembershipNotices() {
  const { t } = useT();
  const { color } = useTheme();
  const { getAccessToken } = useSessionActions();
  const [notices, setNotices] = useState<Notices | null>();
  const [error, setError] = useState<string>();

  const load = useCallback(() => {
    const controller = new AbortController();
    membershipApi
      .notices(getAccessToken(), controller.signal)
      .then((n) => {
        setError(undefined);
        setNotices(n);
        if (n && n.unread > 0) void membershipApi.markRead(undefined, getAccessToken()).catch(() => undefined);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(authErrorMessage(e));
      });
    return () => controller.abort();
  }, [getAccessToken]);
  useFocusEffect(load);
  useSignalRefresh(
    useCallback((s) => isMembershipSignal(s), []),
    () => void load(),
  );

  if (notices === null) return null;
  return (
    <Section title={t("membership.updates")}>
      {error && !notices ? <Notice title={t("membership.cantLoadUpdates")}>{error}</Notice> : null}
      {notices ? (
        <Card style={{ padding: 0, gap: 0, overflow: "hidden" }}>
          {notices.items.length === 0 ? (
            <AppText tone="textMuted" style={{ padding: space[4] }}>
              {t("membership.updatesEmpty")}
            </AppText>
          ) : (
            notices.items.map((n, i) => {
              const text = noticeText(n);
              return (
                <View
                  key={n.id}
                  accessible
                  accessibilityLabel={t("membership.noticeA11y", { role: roleLabel(n.role), text })}
                  style={{ gap: space[1], padding: space[4], borderTopWidth: i === 0 ? 0 : 1, borderTopColor: color.border }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: space[2] }}>
                    <AppText variant="sm" weight={600} style={{ flex: 1 }}>
                      {roleLabel(n.role)}
                    </AppText>
                    <AppText variant="xs" tone="textMuted">
                      {formatWhen(n.at)}
                    </AppText>
                    {!n.read ? (
                      <View style={{ borderWidth: 1, borderColor: color.borderStrong, borderRadius: radius.full, paddingVertical: space[1], paddingHorizontal: space[2] }}>
                        <AppText variant="xs" weight={600}>
                          {t("membership.new")}
                        </AppText>
                      </View>
                    ) : null}
                  </View>
                  <AppText weight={n.read ? 400 : 600}>{text}</AppText>
                </View>
              );
            })
          )}
        </Card>
      ) : null}
    </Section>
  );
}
