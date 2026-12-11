import { View } from "react-native";
import type { AdminApplication } from "@/api/admin";
import { AppText, Icon, PressableCard, StatusPill } from "@/components";
import { applicationStatusEn, suspendedStatusEn } from "@/features/handyman/applicationStatus";
import { formatPostedAt, tradeName } from "@/features/jobs/jobFormat.en";
import { size, space, useTheme } from "@/theme";

/** One application in the admin's list: who, which trade, when, and its status in words. Opens it. */
export function ApplicationRow({ application: a, onPress }: { application: AdminApplication; onPress: () => void }) {
  const { color } = useTheme();
  const status = applicationStatusEn(a.status);
  const meta = `${tradeName(a.trade)} · Applied ${formatPostedAt(a.createdAt)}`;
  return (
    <PressableCard
      accessibilityRole="button"
      accessibilityLabel={`${a.applicant.username}. ${meta}. ${status.label}${a.renewal ? ". Renewal" : ""}${a.suspended ? ". Suspended" : ""}`}
      accessibilityHint="Opens the application"
      onPress={onPress}
      style={{ flexDirection: "row", alignItems: "center", gap: space[3] }}
    >
      <View style={{ flex: 1, gap: space[2] }}>
        <View style={{ gap: space[1] }}>
          <AppText weight={600} numberOfLines={1}>
            {a.applicant.username}
          </AppText>
          <AppText variant="xs" tone="textMuted">
            {meta}
          </AppText>
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space[2] }}>
          <StatusPill label={status.label} tone={status.tone} icon={status.icon} />
          {a.renewal ? <StatusPill label="Renewal" tone="info" icon="refresh" /> : null}
          {a.suspended ? <StatusPill label={suspendedStatusEn().label} tone={suspendedStatusEn().tone} icon={suspendedStatusEn().icon} /> : null}
        </View>
      </View>
      <Icon name="chevronRight" size={size.iconSm} color={color.textMuted} />
    </PressableCard>
  );
}
