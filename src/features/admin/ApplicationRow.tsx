import { Pressable, View } from "react-native";
import type { AdminApplication } from "@/api/admin";
import { AppText, Icon, StatusPill } from "@/components";
import { APPLICATION_STATUS } from "@/features/handyman/applicationStatus";
import { formatPostedAt, tradeName } from "@/features/jobs/jobFormat";
import { radius, size, space, useTheme } from "@/theme";

/** One application in the admin's list: who, which trade, when, and its status in words. Opens it. */
export function ApplicationRow({ application: a, onPress }: { application: AdminApplication; onPress: () => void }) {
  const { color } = useTheme();
  const status = APPLICATION_STATUS[a.status];
  const meta = `${tradeName(a.trade)} · Applied ${formatPostedAt(a.createdAt)}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${a.applicant.username}. ${meta}. ${status.label}`}
      accessibilityHint="Opens the application"
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: space[3],
        padding: space[4],
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: color.border,
        backgroundColor: pressed ? color.surfaceMuted : color.surface,
      })}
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
        <StatusPill label={status.label} tone={status.tone} icon={status.icon} />
      </View>
      <Icon name="chevronRight" size={size.iconMd} color={color.textMuted} />
    </Pressable>
  );
}
