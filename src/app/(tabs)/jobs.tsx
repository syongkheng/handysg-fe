import { useCallback } from "react";
import { View } from "react-native";
import type { CustomerJob } from "@/api/jobs";
import { useFocusEffect, useRouter } from "expo-router";
import { useSession } from "@/auth/SessionProvider";
import { AppText, Button, EmptyState, Screen, SkeletonList, usePullRefresh } from "@/components";
import { GuestTab } from "@/features/auth/GuestTab";
import { Notice } from "@/features/auth/Notice";
import { isFinished } from "@/features/jobs/jobFormat";
import { JobRow } from "@/features/jobs/JobRow";
import { StaleNote } from "@/features/jobs/StaleNote";
import { useMyJobs } from "@/features/jobs/MyJobsProvider";
import { space } from "@/theme";

export default function JobsScreen() {
  const session = useSession();
  if (session.status === "guest") return <GuestTab title="Jobs" reason="see your jobs and quotes" />;
  return <MyJobs />;
}

/** The customer's jobs, newest first (reloads each time the tab is opened). */
function MyJobs() {
  const router = useRouter();
  const jobs = useMyJobs();
  // Opening the tab asks again (a request already on its way is shared).
  const { refresh } = jobs;
  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  return (
    <Screen edges={["top", "left", "right"]} {...usePullRefresh(jobs.refreshNow)}>
      <AppText variant="2xl" accessibilityRole="header">
        Jobs
      </AppText>
      {jobs.status === "loading" ? <SkeletonList label="Loading your jobs" /> : null}
      {jobs.status === "error" ? (
        <>
          <Notice title="Couldn’t load your jobs">{jobs.message}</Notice>
          <Button label="Try again" variant="secondary" onPress={jobs.reload} />
        </>
      ) : null}
      {jobs.status === "done" && jobs.stale ? <StaleNote onRetry={jobs.refreshNow} /> : null}
      {jobs.status === "done" && jobs.jobs.length === 0 ? (
        <EmptyState icon="jobs" title="No jobs yet" action={{ label: "Book a job", onPress: () => router.navigate("/") }}>
          Book a plumber, electrician or locksmith from Home.
        </EmptyState>
      ) : null}
      {jobs.status === "done" && jobs.jobs.length > 0 ? (
        <>
          <JobGroup title="Active" jobs={jobs.jobs.filter((j) => !isFinished(j.status))} />
          <JobGroup title="Past" jobs={jobs.jobs.filter((j) => isFinished(j.status))} />
        </>
      ) : null}
    </Screen>
  );
}

/** Completed and cancelled jobs go under "Past", so live jobs stay at the top. */
function JobGroup({ title, jobs }: { title: string; jobs: CustomerJob[] }) {
  const router = useRouter();
  if (jobs.length === 0) return null;
  return (
    <View style={{ gap: space[3] }}>
      <AppText variant="md" weight={600} accessibilityRole="header">
        {title}
      </AppText>
      {jobs.map((job) => (
        <JobRow key={job.id} job={job} onPress={() => router.push({ pathname: "/job/[id]", params: { id: job.id } })} />
      ))}
    </View>
  );
}
