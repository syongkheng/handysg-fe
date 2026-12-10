import { useState } from "react";
import { Pressable, View } from "react-native";
import { notificationsApi, type Notification, type Notifications } from "@/api/notifications";
import { useSession, useSessionActions } from "@/auth/SessionProvider";
import { AppBar, AppText, Button, EmptyState, Icon, Screen, TextLink } from "@/components";
import { SignedInOnly } from "@/features/account/SignedInOnly";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { formatWhen, tradeName } from "@/features/jobs/jobFormat";
import { StaleNote } from "@/features/jobs/StaleNote";
import { LICENCE_PATH, licenceNoticeIcon, licenceNoticeTitle, notificationIcon, noticeParams, notificationPath, notificationTitle, offersParams } from "@/features/notify/wording";
import { useNotifications } from "@/features/notify/useNotifications";
import { FROM_NOTIFICATIONS } from "@/features/notify/useOpenedFrom";
import { RowGroup } from "@/features/settings/RowGroup";
import { useOpenOnce } from "@/hooks/useOpenOnce";
import { radius, size, space, useTheme } from "@/theme";

/** What has happened on my jobs, opened from the bell on Home. Tapping one opens the job. */
export default function NotificationsScreen() {
  const session = useSession();
  return (
    <Screen header={<AppBar title="Notifications" parent="Home" fallbackHref="/" />} gap={space[4]}>
      <SignedInOnly reason="see your notifications">
        <List key={session.status === "signedIn" ? session.user.publicId : ""} />
      </SignedInOnly>
    </Screen>
  );
}

function List() {
  const open = useOpenOnce();
  const { getAccessToken } = useSessionActions();
  const { state, refresh, reload, apply } = useNotifications();
  const [marking, setMarking] = useState(false);
  const [error, setError] = useState<string>();

  if (state.status === "loading") return <AppText tone="textMuted">Loading your notifications…</AppText>;
  if (state.status === "error") {
    return (
      <>
        <Notice title="Couldn’t load your notifications">{authErrorMessage(state.error)}</Notice>
        <Button label="Try again" variant="secondary" onPress={reload} />
      </>
    );
  }
  const data: Notifications = state.data;

  const readAs = (ids: string[] | undefined, unread: number): Notifications => ({
    unread,
    items: data.items.map((n) => (!ids || ids.includes(n.id) ? { ...n, read: true } : n)),
  });

  async function markAll() {
    setMarking(true);
    setError(undefined);
    try {
      apply(readAs(undefined, (await notificationsApi.markRead(undefined, getAccessToken())).unread));
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setMarking(false);
    }
  }

  function show(n: Notification) {
    if (!n.read) {
      apply(readAs([n.id], Math.max(data.unread - 1, 0)));
      // Opening the job matters more than the mark: if this fails it simply shows as new again.
      notificationsApi.markRead([n.id], getAccessToken()).catch(() => {});
    }
    if (n.kind === "LICENCE") open(LICENCE_PATH);
    else {
      const pathname = notificationPath(n.type, n.side);
      if (pathname === "/work") open({ pathname, params: offersParams() });
      else open({ pathname, params: { id: n.jobId, from: FROM_NOTIFICATIONS, ...noticeParams(n.type) } });
    }
  }

  if (data.items.length === 0) {
    return (
      <>
        {state.stale ? <StaleNote onRetry={refresh} /> : null}
        <EmptyState icon="bell" title="Nothing new yet">
          Updates about your jobs and licences, like a quote or an approval, show up here.
        </EmptyState>
      </>
    );
  }

  return (
    <>
      {state.stale ? <StaleNote onRetry={refresh} /> : null}
      {data.unread > 0 ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: space[3] }}>
          <AppText variant="sm" tone="textMuted">{`${data.unread} new`}</AppText>
          <TextLink label="Mark all as read" onPress={() => void markAll()} disabled={marking} />
        </View>
      ) : null}
      {error ? <Notice title="Couldn’t mark them as read">{error}</Notice> : null}
      <RowGroup>
        {data.items.map((n) => (
          <Row key={n.id} notification={n} onPress={() => show(n)} />
        ))}
      </RowGroup>
    </>
  );
}

/** A notice: its icon, what happened over the trade and time, and a dot while it's new. */
function Row({ notification: n, onPress }: { notification: Notification; onPress: () => void }) {
  const { color } = useTheme();
  const licence = n.kind === "LICENCE";
  const title = licence ? licenceNoticeTitle(n.type, n.trade) : notificationTitle(n);
  const meta = `${tradeName(n.trade)} ${licence ? "licence" : "job"} · ${formatWhen(n.at)}`;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${n.read ? "" : "New. "}${title}. ${meta}`}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: size.row,
        flexDirection: "row",
        alignItems: "center",
        gap: space[3],
        paddingVertical: space[3],
        paddingHorizontal: space[4],
        backgroundColor: pressed ? color.surfaceMuted : color.surface,
      })}
    >
      <Icon name={n.kind === "LICENCE" ? licenceNoticeIcon(n.type) : notificationIcon(n.type)} size={size.iconMd} color={n.read ? color.textMuted : color.link} />
      <View style={{ flex: 1, gap: space[1] }}>
        <AppText weight={n.read ? 400 : 600}>{title}</AppText>
        <AppText variant="xs" tone="textMuted">
          {meta}
        </AppText>
      </View>
      {n.read ? null : <View style={{ width: space[2], height: space[2], borderRadius: radius.full, backgroundColor: color.primary }} />}
    </Pressable>
  );
}
