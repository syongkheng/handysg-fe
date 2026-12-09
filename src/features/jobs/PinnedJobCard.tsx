import { useRouter } from "expo-router";
import { Pressable, View } from "react-native";
import { AppText, Icon, PressableCard, StatusPill } from "@/components";
import { TradeIconChip } from "@/features/handyman/TradeIconChip";
import { TRADES } from "@/features/home/trades";
import { radius, size, space, useTheme } from "@/theme";
import { etaText, handymanName, jobWaitingFor, tradeName } from "./jobFormat";
import { useMyJobs } from "./MyJobsProvider";
import { waitsOnCustomer } from "./needsYou";
import { cardPill, pickPinned } from "./pinnedJob";

/**
 * Design system "Pinned job card": sits just above the tab bar, on every tab, for the customer's
 * most pressing job a handyman has accepted (an answer is due, then on the way, then in progress,
 * then the latest change). One button that opens the job. It shows the trade and who is coming,
 * the status and what happens next, never the address, description, phone or licence number. Shows
 * nothing while loading, on a first error, or with no active job, so the tab bar never jumps; after
 * a failed refresh it keeps what it last showed.
 */
export function PinnedJobCard({ insets }: { insets: { left: number; right: number } }) {
  const router = useRouter();
  const { color } = useTheme();
  const jobs = useMyJobs();
  const pinned = jobs.status === "done" ? pickPinned(jobs.jobs) : undefined;
  if (!pinned) return null;

  const { job, more } = pinned;
  const trade = TRADES.find((t) => t.id === job.trade);
  const pill = cardPill(job);
  const eta = etaText(job);
  const next = eta ?? jobWaitingFor(job);
  const act = waitsOnCustomer(job);
  const who = job.handyman?.available ? handymanName(job.handyman) : "Needs your attention";
  const spoken = eta ? `${pill.label}, ${eta.replace(" min", " minutes").replace("Arriving", "arriving")}` : pill.label;

  return (
    // The card's own strip, so there is no gap above the bar while nothing is pinned.
    <View
      style={{
        backgroundColor: color.bg,
        paddingVertical: space[2],
        paddingLeft: space[3] + insets.left,
        paddingRight: space[3] + insets.right,
      }}
    >
      <PressableCard
        accessibilityRole="button"
        accessibilityLabel={`${tradeName(job.trade)}. ${spoken}. Opens the job.`}
        onPress={() => router.push({ pathname: "/job/[id]", params: { id: job.id } })}
        style={{
          gap: space[2],
          padding: space[3],
          borderColor: act ? color.warning : color.border,
        }}
        testID="pinned-job"
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: space[3] }}>
          <TradeIconChip trade={trade} />
          <View style={{ flex: 1, gap: space[1] }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: space[2],
              }}
            >
              <AppText weight={600} numberOfLines={1} style={{ flexShrink: 0 }}>
                {tradeName(job.trade)}
              </AppText>
              <StatusPill label={pill.label} tone={pill.tone} icon={pill.icon} style={{ flexShrink: 1 }} />
            </View>
            <AppText variant="xs" tone="textMuted" numberOfLines={1}>
              {who}
            </AppText>
          </View>
          <Icon name="chevronRight" size={size.iconSm} color={color.textMuted} />
        </View>
        {next || more > 0 ? (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: space[2],
            }}
          >
            <AppText variant="xs" tone={act ? "warningText" : "textMuted"} numberOfLines={2} style={{ flex: 1 }}>
              {next ?? ""}
            </AppText>
            {more > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${more} more active ${more === 1 ? "job" : "jobs"}. Opens your jobs.`}
                onPress={() => router.navigate("/jobs")}
                style={({ pressed }) => ({
                  minHeight: size.tapTarget,
                  justifyContent: "center",
                  paddingHorizontal: space[3],
                  borderRadius: radius.full,
                  backgroundColor: pressed ? color.surfaceMuted : undefined,
                })}
              >
                <AppText variant="xs" weight={600} tone="link">
                  {`+${more} more`}
                </AppText>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </PressableCard>
    </View>
  );
}
