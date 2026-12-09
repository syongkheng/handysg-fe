import { useLocalSearchParams, useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { AppText, Button, FilterChips, Screen } from "@/components";
import { Notice } from "@/features/auth/Notice";
import { handymanAccess } from "@/features/handyman/access";
import { useHandymanApplications } from "@/features/handyman/useHandymanApplications";
import { AvailableList } from "@/features/work/AvailableList";
import { HeldJobs } from "@/features/work/HeldJobs";
import { MyWorkList } from "@/features/work/MyWorkList";
import { PreferencesRow } from "@/features/work/PreferencesRow";
import { WorkGate } from "@/features/work/WorkGate";

type WorkView = "available" | "mine";
const VIEWS: readonly { value: WorkView; label: string }[] = [
  { value: "available", label: "Available" },
  { value: "mine", label: "My work" },
];

/** With only expired approvals there's nothing to take: just the jobs already held, and the way to apply again. */
function Jobs({ view, onView }: { view: WorkView; onView: (view: WorkView) => void }) {
  const router = useRouter();
  const state = useHandymanApplications();
  if (state.status === "done" && handymanAccess(state.applications) === "lapsed") {
    return (
      <>
        <Notice tone="warning" title="Your licence approval has expired">
          You can’t take new jobs until you’re approved again.
        </Notice>
        <Button label="Apply again" variant="secondary" onPress={() => router.push("/handyman")} />
        <MyWorkList />
      </>
    );
  }
  return (
    <>
      <FilterChips label="Which jobs" options={VIEWS} value={view} onChange={onView} />
      {view === "available" ? (
        <>
          <PreferencesRow />
          <AvailableList />
        </>
      ) : (
        <MyWorkList />
      )}
    </>
  );
}

/** The handyman's tab: open jobs to take, and the ones they hold. Only approved handymen get it; the page also guards itself. */
export default function WorkScreen() {
  // The Active job panel's "+N more" lands on My work; `at` makes a later tap count too.
  const { view: asked, at } = useLocalSearchParams<{ view?: string; at?: string }>();
  const [view, setView] = useState<WorkView>(asked === "mine" ? "mine" : "available");
  const [seen, setSeen] = useState(at);
  if (at !== seen) {
    setSeen(at);
    if (asked === "mine") setView("mine");
  }
  const frame = (content: ReactNode) => (
    <Screen edges={["top", "left", "right"]}>
      <AppText variant="2xl" accessibilityRole="header">
        Work
      </AppText>
      {content}
    </Screen>
  );
  return (
    <WorkGate frame={frame} whenSuspended={<HeldJobs />}>
      {frame(<Jobs view={view} onView={setView} />)}
    </WorkGate>
  );
}
