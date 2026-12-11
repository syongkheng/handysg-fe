import { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import { handymanApi, type EarningsItem } from "@/api/handyman";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppText, Button, Card, EmptyState, Icon, Section, SkeletonList, useRegisterRefresh } from "@/components";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { TRADES } from "@/features/home/trades";
import { formatDate, formatFee, tradeName } from "@/features/jobs/jobFormat";
import { useT } from "@/i18n";
import { useLiveData } from "@/features/jobs/useLiveData";
import { size, space, useTheme } from "@/theme";
import { breakdownRows, earningsNote, jobsText } from "./earningsFormat";
import { TradeIconChip } from "./TradeIconChip";
import { WalletNote } from "./WalletNote";

/**
 * The Wallet tab for a handyman: what their finished jobs were quoted at, by week, month and all
 * time, and the jobs themselves. Quoted amounts only: the app takes no money. Asks again on focus
 * and when the live stream signals. If the API says the profile is suspended, it shows the plain Wallet note.
 */
export function EarningsView() {
  const { getAccessToken } = useSessionActions();
  const { t } = useT();
  const load = useCallback((signal: AbortSignal) => handymanApi.earnings(getAccessToken(), signal), [getAccessToken]);
  const { state, refresh, reload } = useLiveData(load, undefined, { signals: "any" });
  useRegisterRefresh(refresh);

  if (state.status === "loading") return <SkeletonList label={t("handyman.earn.loading")} />;
  if (state.status === "error") {
    // Suspended: staff shut the handyman side, so there's nothing to show and nothing to scare them with.
    if (isSuspended(state.error)) return <WalletNote />;
    return (
      <>
        <Notice title={t("handyman.earn.cantLoad")}>{authErrorMessage(state.error)}</Notice>
        <Button label={t("common.tryAgain")} variant="secondary" onPress={reload} />
      </>
    );
  }
  const e = state.data;
  return (
    <>
      <Card>
        <AppText variant="md" weight={600} accessibilityRole="header">
          {t("handyman.earn.quoted")}
        </AppText>
        <Figure label={t("handyman.earn.week")} cents={e.thisWeekCents} jobs={e.jobsThisWeek} />
        <Figure label={t("handyman.earn.month")} cents={e.thisMonthCents} jobs={e.jobsThisMonth} />
        <Figure label={t("handyman.earn.all")} cents={e.allTimeCents} jobs={e.jobsTotal} />
        <AppText variant="sm" tone="textMuted">
          {earningsNote()}
        </AppText>
      </Card>
      <Section title={t("handyman.earn.completed")}>
        {e.items.length === 0 ? (
          <EmptyState icon="checkCircle" title={t("handyman.earn.none")}>
            {t("handyman.earn.noneBody")}
          </EmptyState>
        ) : (
          <View style={{ gap: space[3] }}>
            {e.items.map((item) => (
              <JobRow key={item.jobId} item={item} />
            ))}
            {e.jobsTotal > e.items.length ? (
              <AppText variant="sm" tone="textMuted">{t("handyman.earn.showing", { shown: String(e.items.length), total: String(e.jobsTotal) })}</AppText>
            ) : null}
          </View>
        )}
      </Section>
    </>
  );
}

const isSuspended = (error: unknown) => (error as { httpStatus?: number } | undefined)?.httpStatus === 403;

function Figure({ label, cents, jobs }: { label: string; cents: number; jobs: number }) {
  const { t } = useT();
  return (
    <View accessible accessibilityLabel={t("handyman.earn.figure", { label, fee: formatFee(cents), jobs: jobsText(jobs) })} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: space[3] }}>
      <View style={{ flexShrink: 1 }}>
        <AppText weight={600}>{label}</AppText>
        <AppText variant="xs" tone="textMuted">
          {jobsText(jobs)}
        </AppText>
      </View>
      <AppText variant="lg" weight={700}>
        {formatFee(cents)}
      </AppText>
    </View>
  );
}

/** One finished job. Tapping it opens what the quote was made of. */
function JobRow({ item }: { item: EarningsItem }) {
  const { color } = useTheme();
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const trade = TRADES.find((tr) => tr.id === item.trade);
  const rows = breakdownRows(item);
  return (
    <Card style={{ padding: 0, gap: 0 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("handyman.earn.rowLabel", { trade: tradeName(item.trade), date: formatDate(item.completedAt), fee: formatFee(item.totalCents) })}
        accessibilityHint={open ? t("handyman.earn.hides") : t("handyman.earn.shows")}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        style={{ minHeight: size.row, padding: space[4], flexDirection: "row", alignItems: "center", gap: space[3] }}
      >
        <TradeIconChip trade={trade} />
        <View style={{ flex: 1, flexShrink: 1 }}>
          <AppText weight={600}>{tradeName(item.trade)}</AppText>
          <AppText variant="xs" tone="textMuted">{t("handyman.earn.completedOn", { date: formatDate(item.completedAt) })}</AppText>
        </View>
        <AppText weight={600}>{formatFee(item.totalCents)}</AppText>
        <View style={{ transform: [{ rotate: open ? "90deg" : "0deg" }] }}>
          <Icon name="chevronRight" size={size.iconMd} color={color.textMuted} />
        </View>
      </Pressable>
      {open ? (
        <View style={{ paddingHorizontal: space[4], paddingBottom: space[4], gap: space[2] }}>
          {rows.length === 0 ? (
            <AppText variant="sm" tone="textMuted">
              {t("handyman.earn.noQuote")}
            </AppText>
          ) : (
            rows.map((r) => (
              <View key={r.label} style={{ flexDirection: "row", justifyContent: "space-between", gap: space[3] }}>
                <AppText variant="sm" tone="textMuted">
                  {r.label}
                </AppText>
                <AppText variant="sm">{r.amount}</AppText>
              </View>
            ))
          )}
        </View>
      ) : null}
    </Card>
  );
}
