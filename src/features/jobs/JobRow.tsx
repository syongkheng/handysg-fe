import { useState } from "react";
import { Pressable, View } from "react-native";
import type { CustomerJob } from "@/api/jobs";
import { AppText, Icon, PressableCard, StatusPill, type IconName } from "@/components";
import { TradeIconChip } from "@/features/handyman/TradeIconChip";
import { TRADES } from "@/features/home/trades";
import { t, tn, useT } from "@/i18n";
import { radius, size, space, useTheme } from "@/theme";
import { waitsOnCustomer } from "./needsYou";
import { etaText, isFinished, jobSteps, jobStageLabel, jobStatusPill, jobStatusTime, jobStepIndex, jobTitle, jobWaitingFor, tradeName, whenLabel, type JobProgress, type JobSide } from "./jobFormat";

/** What a job card shows, from either side. The handyman's also names the district. */
type RowJob = JobProgress &
  Pick<CustomerJob, "description" | "urgency" | "scheduledDate" | "timeSlot" | "statusChangedAt"> & {
    area?: string;
    unreadMessages?: number;
    actions?: readonly string[];
    etaMinutes?: number | null;
    offerCount?: number | null;
  };

interface Cue {
  icon: IconName;
  text: string;
  /** Words and an icon always, so the colour is never the only signal. */
  tone: "link" | "warningText" | "textMuted";
}

/**
 * Small notes under the meta line, where the data exists: the arrival estimate (the customer's
 * side), a new time waiting for an answer (the status pill already says so for a quote or a
 * "is it done?") and unread messages.
 */
function cuesFor(job: RowJob, side: JobSide): Cue[] {
  const cues: Cue[] = [];
  const eta = side === "CUSTOMER" ? etaText(job) : undefined;
  if (eta) cues.push({ icon: "pin", text: eta, tone: "textMuted" });
  if (job.actions?.includes("ACCEPT_TIME")) cues.push({ icon: "calendar", text: t("jobpage.row.newTime"), tone: "warningText" });
  const unread = isFinished(job.status) ? 0 : (job.unreadMessages ?? 0); // a finished job's thread can't be answered
  if (unread > 0) cues.push({ icon: "message", text: tn("jobpage.row.newMessages", unread), tone: "link" });
  return cues;
}

/**
 * Design system "Job card": the trade's icon chip, the job's title (up to two lines) over a meta
 * line ("Plumber · Tomorrow, 9am – 12pm"), then a footer with the status pill and a small progress
 * bar coloured like the job timeline (green done, amber next, grey later). A cancelled job is
 * muted: grey chip, muted title, a grey pill and a grey bar stopped where it was cancelled.
 * With `onPress` it's a button with a chevron.
 */
export function JobRow({ job, onPress, side = "CUSTOMER" }: { job: RowJob; onPress?: () => void; side?: JobSide }) {
  const { color } = useTheme();
  useT(); // redraw when the language changes
  const pill = jobStatusPill(job, side);
  const meta = [tradeName(job.trade), whenLabel(job), job.area].filter(Boolean).join(" · ");
  const title = jobTitle(job.description);
  const cancelled = job.status === "CANCELLED";
  const trade = TRADES.find((t) => t.id === job.trade);
  const cues = cuesFor(job, side);
  // An answer only the customer can give is due: the pill already says so in words; a warning border helps the card stand out in a list.
  const needsYou = side === "CUSTOMER" && !!job.actions && waitsOnCustomer({ actions: job.actions, status: job.status, offerCount: job.offerCount });

  return (
    <PressableCard
      accessibilityRole={onPress ? "button" : undefined}
      accessible
      accessibilityLabel={[title, meta, pill.label, ...cues.map((c) => c.text), progressSummary(job, side)].join(". ")}
      accessibilityHint={onPress ? t("jobpage.row.opens") : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={[{ gap: space[3] }, needsYou && { borderColor: color.warning }]}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: space[3] }}>
        <TradeIconChip trade={trade} muted={cancelled} />
        <View style={{ flex: 1, gap: space[1] }}>
          <AppText weight={600} numberOfLines={2} tone={cancelled ? "textMuted" : "text"}>
            {title}
          </AppText>
          {/* One line, so cards in a list stay alike: the trade and time keep their room, the district gives way. */}
          <View style={{ flexDirection: "row" }}>
            <AppText variant="xs" tone="textMuted" numberOfLines={1} style={{ flexShrink: 0 }}>
              {[tradeName(job.trade), whenLabel(job)].join(" · ")}
            </AppText>
            {job.area ? (
              <AppText variant="xs" tone="textMuted" numberOfLines={1} style={{ flexShrink: 1 }}>
                {` · ${job.area}`}
              </AppText>
            ) : null}
          </View>
          {cues.length > 0 ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: space[3], rowGap: space[1] }}>
              {cues.map((c) => (
                <View key={c.text} style={{ flexDirection: "row", alignItems: "center", gap: space[1] }}>
                  <Icon name={c.icon} size={size.iconXs} color={color[c.tone]} />
                  <AppText variant="xs" weight={600} tone={c.tone}>
                    {c.text}
                  </AppText>
                </View>
              ))}
            </View>
          ) : null}
        </View>
        {onPress ? <Icon name="chevronRight" size={size.iconSm} color={color.textMuted} /> : null}
      </View>

      <View style={{ height: 1, backgroundColor: color.border }} />

      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space[3] }}>
        <StatusPill label={pill.label} tone={pill.tone} icon={pill.icon} />
        <ProgressBar job={job} side={side} onPress={onPress} />
      </View>
    </PressableCard>
  );
}

/**
 * Four segments coloured like the job timeline: green done/current, amber next, grey later; all grey
 * up to where a cancelled job stopped. Press and hold shows a bubble with the stage ("Step 1 of 4 ·
 * Posted", when it got there and what it's waiting for) until released. A short tap opens the job like the rest of the card.
 */
function ProgressBar({ job, side, onPress }: { job: RowJob; side: JobSide; onPress?: () => void }) {
  const { color } = useTheme();
  const [held, setHeld] = useState(false);
  const step = jobStepIndex(job);
  const cancelled = job.status === "CANCELLED";
  const stage = jobStageLabel(job);
  const waiting = jobWaitingFor(job, side);
  const segment = (i: number) => {
    if (cancelled) return i <= step ? color.textMuted : color.border;
    return i <= step ? color.success : i === step + 1 ? color.warning : color.border;
  };

  return (
    <Pressable
      accessible={false}
      onPress={onPress}
      onLongPress={() => setHeld(true)}
      onPressOut={() => setHeld(false)}
      delayLongPress={300}
      hitSlop={{ top: space[5], bottom: space[5], left: space[2], right: space[2] }}
      testID="job-progress"
    >
      {held ? (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            right: 0,
            bottom: space[4],
            minWidth: 200, // an absolute bubble would otherwise wrap to the narrow bar
            gap: space[1],
            paddingVertical: space[2],
            paddingHorizontal: space[3],
            borderRadius: radius.sm,
            backgroundColor: color.text, // an inverted bubble: dark on light, light on dark
          }}
        >
          <AppText variant="xs" weight={600} tone="textInverse">
            {stage}
          </AppText>
          <AppText variant="xs" tone="textInverse">
            {jobStatusTime(job)}
          </AppText>
          {waiting ? (
            <AppText variant="xs" tone="textInverse">
              {waiting}
            </AppText>
          ) : null}
        </View>
      ) : null}
      <View style={{ flexDirection: "row", gap: space[1], paddingVertical: space[2] }}>
        {jobSteps().map((s, i) => (
          <View key={s} style={{ width: space[5], height: space[1], borderRadius: radius.full, backgroundColor: segment(i) }} />
        ))}
      </View>
    </Pressable>
  );
}

/** What the hold bubble shows, for screen readers (which can't press and hold the bar). */
function progressSummary(job: RowJob, side: JobSide): string {
  const waiting = jobWaitingFor(job, side);
  return [jobStageLabel(job), jobStatusTime(job), waiting].filter(Boolean).join(". ");
}
