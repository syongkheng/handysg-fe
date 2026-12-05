import type { HandymanJob } from "@/api/handymanJobs";
import { AppText, StatusPill } from "@/components";
import { jobStatusPill, tradeName } from "@/features/jobs/jobFormat";

/** A job the handyman holds. */
export function AssignedJob({ job }: { job: HandymanJob }) {
  const pill = jobStatusPill(job, "HANDYMAN");
  return (
    <>
      <StatusPill label={pill.label} tone={pill.tone} icon={pill.icon} />
      <AppText variant="2xl" accessibilityRole="header">
        {`${tradeName(job.trade)} job`}
      </AppText>
      <AppText>{job.description}</AppText>
    </>
  );
}
