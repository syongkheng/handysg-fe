import { useFocusEffect, useRouter } from "expo-router";
import { useCallback } from "react";
import { View } from "react-native";
import { useSession } from "@/auth/SessionProvider";
import { useRequireAuth } from "@/auth/useRequireAuth";
import { AppText, Screen, Section, SkeletonList, TextLink, useRegisterRefresh } from "@/components";
import { IconButton } from "@/components/IconButton";
import { SignInPrompt } from "@/features/auth/SignInPrompt";
import { AddressChip } from "@/features/home/AddressChip";
import { TradeTiles } from "@/features/home/TradeTiles";
import { useAddresses } from "@/features/address/useAddresses";
import { formatAddress } from "@/features/jobs/jobFormat";
import { JobRow } from "@/features/jobs/JobRow";
import { StaleNote } from "@/features/jobs/StaleNote";
import { useMyJobs } from "@/features/jobs/MyJobsProvider";
import { useNotifications } from "@/features/notify/useNotifications";
import { useOpenOnce } from "@/hooks/useOpenOnce";
import { space } from "@/theme";

/**
 * Home (wireframe A-Home). Anyone can browse it. Booking a trade, setting an address and
 * notifications need an account, so as a guest they open the log-in screen.
 */
export default function HomeScreen() {
  const session = useSession();
  const requireAuth = useRequireAuth();
  const router = useRouter();
  const signedIn = session.status === "signedIn";
  const addresses = useAddresses();
  const notifications = useNotifications();
  // The bell only hints: if this can't load, the notifications page says why.
  const unread = notifications.state.status === "done" ? notifications.state.data.unread : 0;
  const open = useOpenOnce();
  const defaultAddress = addresses.status === "done" ? (addresses.addresses.find((a) => a.isDefault) ?? addresses.addresses[0]) : undefined;

  return (
    <Screen edges={["top", "left", "right"]} gap={space[6]}>
      {/* The question, then where (context), then what (the choice). */}
      <View style={{ gap: space[4] }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space[3] }}>
          <View style={{ gap: space[1], flexShrink: 1 }}>
            <AppText variant="sm" tone="textMuted">
              {signedIn ? `Hi ${session.user.username}` : "Hi there"}
            </AppText>
            <AppText variant="2xl" accessibilityRole="header">
              What needs fixing?
            </AppText>
          </View>
          <IconButton
            icon="bell"
            label={unread ? `Notifications, ${unread} new` : "Notifications"}
            dot={unread > 0}
            onPress={() => requireAuth("see your notifications", () => open("/notifications"))}
          />
        </View>
        {/* Context, not a choice: lighter than the trade cards. */}
        <AddressChip address={defaultAddress ? formatAddress(defaultAddress) : undefined} onPress={() => requireAuth("save your service address", () => router.push("/addresses"))} />
      </View>

      <Section title="Choose a service">
        <TradeTiles
          onSelect={(trade) =>
            requireAuth(`book ${trade.withArticle}`, () => router.push({ pathname: "/book/[trade]", params: { trade: trade.id.toLowerCase() } }))
          }
        />
      </Section>

      <Section title="Your jobs">
        {signedIn ? (
          <RecentJobs />
        ) : (
          <SignInPrompt
            title="Track your jobs"
            reason="see your jobs, quotes and handyman updates"
            onLogIn={() => router.push({ pathname: "/login", params: { reason: "see your jobs" } })}
          />
        )}
      </Section>
    </Screen>
  );
}

/** Home shows the latest few jobs; the Jobs tab has them all. */
const RECENT_JOBS = 3;

function RecentJobs() {
  const router = useRouter();
  const jobs = useMyJobs();
  useRegisterRefresh(jobs.refreshNow);
  const { refresh } = jobs;
  // Opening the tab asks again (a request already on its way is shared).
  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );
  if (jobs.status === "loading") return <SkeletonList label="Loading your jobs" count={2} />;
  if (jobs.status === "error") return <AppText tone="textMuted">{jobs.message}</AppText>;
  if (jobs.jobs.length === 0) return <AppText tone="textMuted">No jobs yet. Pick a trade above to book one.</AppText>;
  return (
    <View style={{ gap: space[3] }}>
      {jobs.stale ? <StaleNote onRetry={jobs.refreshNow} /> : null}
      {jobs.jobs.slice(0, RECENT_JOBS).map((job) => (
        <JobRow key={job.id} job={job} onPress={() => router.push({ pathname: "/job/[id]", params: { id: job.id } })} />
      ))}
      {jobs.jobs.length > RECENT_JOBS ? (
        <View style={{ alignItems: "flex-start" }}>
          <TextLink label="See all jobs" onPress={() => router.push("/jobs")} />
        </View>
      ) : null}
    </View>
  );
}
