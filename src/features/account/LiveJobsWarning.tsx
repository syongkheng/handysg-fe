import { AppText } from "@/components";
import { Notice } from "@/features/auth/Notice";
import { useUnfinishedJobs } from "./useUnfinishedJobs";

const jobs = (n: number) => (n === 1 ? "1 unfinished job" : `${n} unfinished jobs`);

/** What deleting the account does to jobs still under way. Nothing when we know there are none. */
export function LiveJobsWarning() {
  const found = useUnfinishedJobs();
  if (found && found.posted === 0 && found.accepted === 0) return null;
  const lines = found
    ? [
        found.posted > 0 ? `You have ${jobs(found.posted)} that you posted. Deleting your account cancels ${found.posted === 1 ? "it" : "them"}.` : undefined,
        found.accepted === undefined
          ? "If you still hold jobs you accepted as a handyman, those not started go back to other handymen and started ones are cancelled."
          : found.accepted > 0
            ? `You have ${jobs(found.accepted)} that you accepted. Work not yet started goes back to other handymen; work already started is cancelled.`
            : undefined,
      ].filter((line) => line !== undefined)
    : ["Any unfinished job you posted is cancelled. Jobs you accepted go back to other handymen if not started, and are cancelled if they were."];
  return (
    <Notice tone="warning" title="Your unfinished jobs">
      {lines.map((line) => (
        <AppText key={line} variant="sm">
          {line}
        </AppText>
      ))}
    </Notice>
  );
}
