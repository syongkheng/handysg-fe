import { View } from "react-native";
import type { AdminApplication } from "@/api/admin";
import { AppText, StatusPill } from "@/components";
import { APPLICATION_STATUS } from "@/features/handyman/applicationStatus";
import { formatPostedAt, tradeName } from "@/features/jobs/jobFormat";
import { radius, space, useTheme } from "@/theme";

/** One application in the admin's list: who, which trade, when, and its status in words. */
export function ApplicationRow({ application: a }: { application: AdminApplication }) {
  const { color } = useTheme();
  const status = APPLICATION_STATUS[a.status];
  const meta = `${tradeName(a.trade)} · Applied ${formatPostedAt(a.createdAt)}`;
  return (
    <View
      accessible
      accessibilityLabel={`${a.applicant.username}. ${meta}. ${status.label}`}
      style={{ gap: space[2], padding: space[4], borderRadius: radius.lg, borderWidth: 1, borderColor: color.border, backgroundColor: color.surface }}
    >
      <View style={{ gap: space[1] }}>
        <AppText weight={600} numberOfLines={1}>
          {a.applicant.username}
        </AppText>
        <AppText variant="xs" tone="textMuted">
          {meta}
        </AppText>
      </View>
      <StatusPill label={status.label} tone={status.tone} icon={status.icon} />
    </View>
  );
}
