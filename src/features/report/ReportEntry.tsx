import { View } from "react-native";
import { StatusPill, TextLink } from "@/components";
import type { JobSide } from "@/features/jobs/jobFormat";
import { useOpenOnce } from "@/hooks/useOpenOnce";

/** At the foot of a job page: a quiet link to report a problem, or a pill once mine is with staff. */
export function ReportEntry({ side, jobId, reported }: { side: JobSide; jobId: string; reported: boolean }) {
  const open = useOpenOnce();
  return (
    <View style={{ alignItems: "center" }}>
      {reported ? (
        <StatusPill label="Problem reported to HandySG" tone="info" icon="check" style={{ alignSelf: "center" }} />
      ) : (
        <TextLink label="Report a problem" onPress={() => open({ pathname: side === "HANDYMAN" ? "/work/[id]/report" : "/job/[id]/report", params: { id: jobId } })} />
      )}
    </View>
  );
}
