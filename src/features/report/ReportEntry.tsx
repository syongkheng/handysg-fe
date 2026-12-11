import { View } from "react-native";
import { StatusPill, TextLink } from "@/components";
import type { JobSide } from "@/features/jobs/jobFormat";
import { useOpenOnce } from "@/hooks/useOpenOnce";
import { useT } from "@/i18n";

/** At the foot of a job page: a quiet link to report a problem, or a pill once mine is with staff. */
export function ReportEntry({ side, jobId, reported }: { side: JobSide; jobId: string; reported: boolean }) {
  const open = useOpenOnce();
  const { t } = useT();
  return (
    <View style={{ alignItems: "center" }}>
      {reported ? (
        <StatusPill label={t("report.reported")} tone="info" icon="check" style={{ alignSelf: "center" }} />
      ) : (
        <TextLink label={t("report.title")} onPress={() => open({ pathname: side === "HANDYMAN" ? "/work/[id]/report" : "/job/[id]/report", params: { id: jobId } })} />
      )}
    </View>
  );
}
