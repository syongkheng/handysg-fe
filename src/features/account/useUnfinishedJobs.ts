import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ApiError } from "@/api/ApiError";
import { handymanJobsApi } from "@/api/handymanJobs";
import { jobsApi, type JobStatus } from "@/api/jobs";
import { useSession, useSessionActions } from "@/auth/SessionProvider";
import { isFinished } from "@/features/jobs/jobFormat";

export interface UnfinishedJobs {
  /** Jobs they posted. */
  posted: number;
  /** Jobs they accepted as a handyman. */
  accepted: number;
}

/**
 * How many unfinished jobs deleting the account would affect. Undefined while loading or when it
 * can't be told, so the screen warns in general terms instead of promising there are none.
 */
export function useUnfinishedJobs(): UnfinishedJobs | undefined {
  const session = useSession();
  const { getAccessToken } = useSessionActions();
  const userId = session.status === "signedIn" && session.user.ageStatus === "OK" ? session.user.publicId : undefined;
  const [held, setHeld] = useState<{ userId: string; jobs: UnfinishedJobs }>();

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      const controller = new AbortController();
      const count = async (list: Promise<{ status: JobStatus }[]>) => {
        try {
          return (await list).filter((j) => !isFinished(j.status)).length;
        } catch (e) {
          // Not allowed to have such jobs (not a customer, or not an approved handyman): none.
          if (e instanceof ApiError && e.httpStatus === 403) return 0;
          throw e;
        }
      };
      Promise.all([count(jobsApi.list(getAccessToken(), controller.signal)), count(handymanJobsApi.list(getAccessToken(), controller.signal))]).then(
        ([posted, accepted]) => {
          if (!controller.signal.aborted) setHeld({ userId, jobs: { posted, accepted } });
        },
        () => {
          if (!controller.signal.aborted) setHeld(undefined);
        },
      );
      return () => controller.abort();
    }, [userId, getAccessToken]),
  );

  return held && held.userId === userId ? held.jobs : undefined;
}
