import { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import { handymanApi, type EarningsItem } from "@/api/handyman";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppText, Button, Card, EmptyState, Icon, Section, SkeletonList, useRegisterRefresh } from "@/components";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { TRADES } from "@/features/home/trades.en";
import { formatDate, formatFee, tradeName } from "@/features/jobs/jobFormat.en";
import { useLiveData } from "@/features/jobs/useLiveData";
import { size, space, useTheme } from "@/theme";
import { breakdownRows, EARNINGS_NOTE, jobsText } from "./earningsFormat";
import { TradeIconChip } from "./TradeIconChip";
import { WalletNote } from "./WalletNote";

/**
 * The Wallet tab for a handyman: what their finished jobs were quoted at, by week, month and all
 * time, and the jobs themselves. Quoted amounts only: the app takes no money. Asks again on focus
 * and when the live stream signals. If the API says the profile is suspended, it shows the plain Wallet note.
 */
export function EarningsView() {
  const { getAccessToken } = useSessionActions();
  const load = useCallback((signal: AbortSignal) => handymanApi.earnings(getAccessToken(), signal), [getAccessToken]);
  const { state, refresh, reload } = useLiveData(load, undefined, { signals: "any" });
  useRegisterRefresh(refresh);

  if (state.status === "loading") return <SkeletonList label="Loading your earnings" />;
  if (state.status === "error") {
    // Suspended: staff shut the handyman side, so there's nothing to show and nothing to scare them with.
    if (isSuspended(state.error)) return <WalletNote />;
    return (
      <>
        <Notice title="Couldn’t load your earnings">{authErrorMessage(state.error)}</Notice>
        <Button label="Try again" variant="secondary" onPress={reload} />
      </>
    );
  }
  const e = state.data;
  return (
    <>
      <Card>
        <AppText variant="md" weight={600} accessibilityRole="header">
          Quoted earnings
        </AppText>
        <Figure label="This week" cents={e.thisWeekCents} jobs={e.jobsThisWeek} />
        <Figure label="This month" cents={e.thisMonthCents} jobs={e.jobsThisMonth} />
        <Figure label="All time" cents={e.allTimeCents} jobs={e.jobsTotal} />
        <AppText variant="sm" tone="textMuted">
          {EARNINGS_NOTE}
        </AppText>
      </Card>
      <Section title="Completed jobs">
        {e.items.length === 0 ? (
          <EmptyState icon="checkCircle" title="No completed jobs yet">
            Jobs your customers confirm will show up here.
          </EmptyState>
        ) : (
          <View style={{ gap: space[3] }}>
            {e.items.map((item) => (
              <JobRow key={item.jobId} item={item} />
            ))}
            {e.jobsTotal > e.items.length ? (
              <AppText variant="sm" tone="textMuted">{`Showing your latest ${e.items.length} of ${e.jobsTotal} jobs.`}</AppText>
            ) : null}
          </View>
        )}
      </Section>
    </>
  );
}

const isSuspended = (error: unknown) => (error as { httpStatus?: number } | undefined)?.httpStatus === 403;

function Figure({ label, cents, jobs }: { label: string; cents: number; jobs: number }) {
  return (
    <View accessible accessibilityLabel={`${label}: ${formatFee(cents)}, ${jobsText(jobs)}`} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: space[3] }}>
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
  const [open, setOpen] = useState(false);
  const trade = TRADES.find((t) => t.id === item.trade);
  const rows = breakdownRows(item);
  return (
    <Card style={{ padding: 0, gap: 0 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${tradeName(item.trade)}, ${formatDate(item.completedAt)}, ${formatFee(item.totalCents)}`}
        accessibilityHint={open ? "Hides the breakdown" : "Shows the breakdown"}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        style={{ minHeight: size.row, padding: space[4], flexDirection: "row", alignItems: "center", gap: space[3] }}
      >
        <TradeIconChip trade={trade} />
        <View style={{ flex: 1, flexShrink: 1 }}>
          <AppText weight={600}>{tradeName(item.trade)}</AppText>
          <AppText variant="xs" tone="textMuted">{`Completed ${formatDate(item.completedAt)}`}</AppText>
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
              No quote details for this job.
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
