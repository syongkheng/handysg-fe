import { useRouter } from "expo-router";
import { View } from "react-native";
import type { SupportRequest } from "@/api/support";
import { AppText, Button, EmptyState, PressableCard, SkeletonList, StatusPill, type PillTone } from "@/components";
import { Notice } from "@/features/auth/Notice";
import { formatWhen } from "@/features/jobs/jobFormat";
import { useT } from "@/i18n";
import { radius, size, space, useTheme } from "@/theme";
import { categoryLabel, statusLabel } from "./supportText";
import { useSupportList } from "./useSupportList";
import { useSupportOptions } from "./useSupportOptions";

const TONES: Record<string, PillTone> = { OPEN: "info", REPLIED: "success", CLOSED: "neutral" };

/** My requests, newest first, with the status in words and a dot for a reply I haven't read. */
export function SupportList() {
  const { t } = useT();
  const router = useRouter();
  const options = useSupportOptions();
  const list = useSupportList();
  if (options === null) return <AppText tone="textMuted">{t("support.off")}</AppText>;
  if (list.status === "loading") return <SkeletonList label={t("support.loading")} count={3} />;
  if (list.status === "error") {
    return (
      <>
        <Notice title={t("support.cantLoad")}>{list.message}</Notice>
        <Button label={t("common.tryAgain")} variant="secondary" onPress={list.reload} />
      </>
    );
  }
  return (
    <>
      <View style={{ gap: space[1] }}>
        <AppText tone="textMuted">{t("support.listIntro")}</AppText>
        <AppText variant="sm" tone="textMuted">
          {t("support.reportHint")}
        </AppText>
      </View>
      <Button label={t("support.newRequest")} onPress={() => router.push("/support/new")} />
      {list.refreshError ? <Notice title={t("support.cantLoad")}>{list.refreshError}</Notice> : null}
      {list.items.length === 0 ? (
        <EmptyState icon="message" title={t("support.emptyTitle")}>
          {t("support.emptyBody")}
        </EmptyState>
      ) : (
        <View style={{ gap: space[3] }}>
          <AppText variant="md" weight={600} accessibilityRole="header">
            {t("support.yourRequests")}
          </AppText>
          {list.items.map((r) => (
            <Row key={r.id} request={r} unread={list.unread.has(r.id)} />
          ))}
        </View>
      )}
    </>
  );
}

function Row({ request, unread }: { request: SupportRequest; unread: boolean }) {
  const { t } = useT();
  const { color } = useTheme();
  const router = useRouter();
  const category = categoryLabel(request.category);
  const status = statusLabel(request.status);
  const when = formatWhen(request.createdAt);
  return (
    <PressableCard
      style={{ gap: space[2] }}
      accessibilityRole="link"
      accessibilityLabel={t(unread ? "support.rowA11yNew" : "support.rowA11y", { category, status, when })}
      onPress={() => router.push({ pathname: "/support/[id]", params: { id: request.id } })}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: space[2] }}>
        {unread ? <View accessible={false} style={{ width: space[2], height: space[2], borderRadius: radius.full, backgroundColor: color.primary }} /> : null}
        <AppText variant="md" weight={unread ? 700 : 600} style={{ flex: 1 }}>
          {category}
        </AppText>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space[2], minHeight: size.iconMd }}>
        <StatusPill label={status} tone={TONES[request.status] ?? "info"} />
        {unread ? <StatusPill label={t("support.newReply")} tone="info" /> : null}
      </View>
      <AppText variant="sm" tone="textMuted">
        {when}
      </AppText>
    </PressableCard>
  );
}
