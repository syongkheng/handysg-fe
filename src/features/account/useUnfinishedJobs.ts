import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ApiError } from "@/api/ApiError";
import { handymanApi } from "@/api/handyman";
import { handymanJobsApi } from "@/api/handymanJobs";
import { jobsApi, type JobStatus } from "@/api/jobs";
import { useSession, useSessionActions } from "@/auth/SessionProvider";
import { handymanAccess } from "@/features/handyman/access";
import { isFinished } from "@/features/jobs/jobFormat";

export interface UnfinishedJobs {
  /** Jobs they posted. */
  posted: number;
  /** Jobs they accepted as a handyman; undefined if they've applied as one but may not see them now. */
  accepted: number | undefined;
}

const unfinished = (jobs: { status: JobStatus }[]) => jobs.filter((j) => !isFinished(j.status)).length;
const isForbidden = (e: unknown) => e instanceof ApiError && e.httpStatus === 403;

/**
 * How many unfinished jobs deleting the account would affect. Undefined while loading or when it
 * can't be told, so the screen warns in general terms instead of promising there are none.
 */
export function useUnfinishedJobs(): UnfinishedJobs | undefined {
  const session = useSession();
  const { getAccessToken } = useSessionActions();
  const user = session.status === "signedIn" && session.user.ageStatus === "OK" ? session.user : undefined;
  const userId = user?.publicId;
  const customer = user?.type === "CUSTOMER";
  const [held, setHeld] = useState<{ userId: string; jobs: UnfinishedJobs }>();

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      const controller = new AbortController();
      const posted = async () => {
        try {
          return unfinished(await jobsApi.list(getAccessToken(), controller.signal));
        } catch (e) {
          if (isForbidden(e)) return 0; // not an account that posts jobs
          throw e;
        }
      };
      const accepted = async () => {
        if (!customer) return 0;
        const applications = await handymanApi.applications(getAccessToken(), controller.signal);
        // Never applied: can't hold a job.
        if (applications.length === 0) return 0;
        // The job list is only open to handymen approved now or before, and not suspended; anyone
        // else may still hold jobs: unknown, not none.
        const access = handymanAccess(applications);
        if (access === "suspended" || access === "none") return undefined;
        try {
          return unfinished(await handymanJobsApi.list(getAccessToken(), controller.signal));
        } catch (e) {
          if (isForbidden(e)) return undefined; // suspended meanwhile
          throw e;
        }
      };
      Promise.all([posted(), accepted()]).then(
        ([p, a]) => {
          if (!controller.signal.aborted) setHeld({ userId, jobs: { posted: p, accepted: a } });
        },
        () => {
          if (!controller.signal.aborted) setHeld(undefined);
        },
      );
      return () => controller.abort();
    }, [userId, customer, getAccessToken]),
  );

  return held && held.userId === userId ? held.jobs : undefined;
}
