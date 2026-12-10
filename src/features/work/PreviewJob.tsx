import { View } from "react-native";
import { offersOn, type AvailableJob } from "@/api/handymanJobs";
import { AppText, Card, Icon, Section, StatusPill } from "@/components";
import { formatFee, formatWhen, photoCountText, tradeName, whenLabel } from "@/features/jobs/jobFormat.en";
import { size, space, useTheme } from "@/theme";
import { FactRow } from "@/features/jobs/FactRow";

/** An open job before accepting: the problem, roughly where, when and the fee. No address, no customer. */
export function PreviewJob({ job }: { job: AvailableJob }) {
  const { color } = useTheme();
  const after = offersOn(job) ? "the customer chooses you" : "you accept";
  return (
    <>
      <View style={{ gap: space[3] }}>
        {job.urgency === "URGENT" ? <StatusPill label="Urgent" tone="warning" icon="bolt" /> : null}
        <AppText variant="2xl" accessibilityRole="header">
          {`${tradeName(job.trade)} job`}
        </AppText>
        <AppText tone="textMuted">{`Open since ${formatWhen(job.openSince)}`}</AppText>
      </View>
      <Section title="The problem">
        <Card>
          <AppText>{job.description}</AppText>
          {job.photoCount ? (
            <AppText variant="xs" tone="textMuted">
              {`${photoCountText(job.photoCount)} attached. You can see ${job.photoCount === 1 ? "it" : "them"} after ${after}.`}
            </AppText>
          ) : null}
        </Card>
      </Section>
      <Section title="Where and when">
        <Card>
          <FactRow label="Area" value={job.area} />
          <FactRow label="When" value={whenLabel(job)} />
          <View style={{ flexDirection: "row", gap: space[2] }}>
            <Icon name="lock" size={size.iconSm} color={color.textMuted} />
            <AppText variant="xs" tone="textMuted" style={{ flex: 1 }}>
              {`The address stays hidden until ${after}.`}
            </AppText>
          </View>
        </Card>
      </Section>
      <Section title="Pay">
        <Card>
          <FactRow label="Call-out fee" value={formatFee(job.callOutFeeCents)} />
          <AppText variant="xs" tone="textMuted">
            You quote the repair and the customer approves it before work starts.
          </AppText>
          <AppText variant="xs" tone="textMuted">
            HandySG doesn’t take payment in the app yet. The customer pays you directly.
          </AppText>
        </Card>
      </Section>
    </>
  );
}
