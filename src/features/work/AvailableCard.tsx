import { Pressable, View } from "react-native";
import type { AvailableJob } from "@/api/handymanJobs";
import { AppText, Icon, StatusPill } from "@/components";
import { TradeIconChip } from "@/features/handyman/TradeIconChip";
import { TRADES } from "@/features/home/trades";
import { formatFee, jobTitle, photoCountText, tradeName, whenLabel } from "@/features/jobs/jobFormat";
import { radius, size, space, useTheme } from "@/theme";

/** An open job a handyman could take: what it is, roughly where, when, and the call-out fee. */
export function AvailableCard({ job, onPress }: { job: AvailableJob; onPress: () => void }) {
  const { color } = useTheme();
  const trade = TRADES.find((t) => t.id === job.trade);
  const title = jobTitle(job.description);
  const meta = `${tradeName(job.trade)} · ${job.area}`;
  const when = job.photoCount ? `${whenLabel(job)} · ${photoCountText(job.photoCount)}` : whenLabel(job);
  const fee = `Call-out fee ${formatFee(job.callOutFeeCents)}`;
  const urgent = job.urgency === "URGENT";
  const preferred = job.preferred ? "In your preferred area" : "";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, meta, when, fee, preferred].filter(Boolean).join(". ")}
      accessibilityHint="Opens the job"
      onPress={onPress}
      style={({ pressed }) => ({
        gap: space[3],
        padding: space[4],
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: color.border,
        backgroundColor: pressed ? color.surfaceMuted : color.surface,
      })}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: space[3] }}>
        {trade ? <TradeIconChip trade={trade} /> : null}
        <View style={{ flex: 1, gap: space[1] }}>
          <AppText weight={600} numberOfLines={2}>
            {title}
          </AppText>
          <AppText variant="xs" tone="textMuted">
            {meta}
          </AppText>
          <AppText variant="xs" tone="textMuted">
            {when}
          </AppText>
        </View>
        <Icon name="chevronRight" size={size.iconSm} color={color.textMuted} />
      </View>
      <View style={{ height: 1, backgroundColor: color.border }} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: space[2] }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space[2] }}>
          {urgent ? <StatusPill label="Urgent" tone="warning" icon="bolt" /> : <StatusPill label="Scheduled" tone="neutral" icon="calendar" />}
          {job.preferred ? <StatusPill label="Your area" tone="info" icon="pin" /> : null}
        </View>
        <AppText variant="sm" weight={600}>
          {fee}
        </AppText>
      </View>
    </Pressable>
  );
}
