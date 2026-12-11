import { t, useT } from "@/i18n";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { AppText, Button, FilterChips, Screen } from "@/components";
import { Notice } from "@/features/auth/Notice";
import { handymanAccess } from "@/features/handyman/access";
import { useHandymanApplications } from "@/features/handyman/useHandymanApplications";
import { AvailableList } from "@/features/work/AvailableList";
import { HeldJobs } from "@/features/work/HeldJobs";
import { MyOffers } from "@/features/work/MyOffers";
import { useMyOffers, waitingOffers } from "@/features/work/useMyOffers";
import { MyWorkList } from "@/features/work/MyWorkList";
import { PreferencesRow } from "@/features/work/PreferencesRow";
import { WorkGate } from "@/features/work/WorkGate";

type WorkView = "available" | "offers" | "mine";

/** "My offers" is there only when the server has offers on; its number counts offers still waiting, nothing else. */
function views(offersOn: boolean, waiting: number): readonly { value: WorkView; label: string }[] {
  return [
    { value: "available", label: t("work.available") },
    ...(offersOn ? [{ value: "offers" as const, label: waiting > 0 ? t("work.myOffersN", { n: String(waiting) }) : t("work.myOffers") }] : []),
    { value: "mine", label: t("work.myWork") },
  ];
}

/** With only expired approvals there's nothing to take: just the jobs already held, and the way to apply again. */
function Jobs({ view, onView }: { view: WorkView; onView: (view: WorkView) => void }) {
  const { t } = useT();
  const router = useRouter();
  const state = useHandymanApplications();
  const lapsed = state.status === "done" && handymanAccess(state.applications) === "lapsed";
  // Null data: the server has offers off, so there is no "My offers" at all.
  const offers = useMyOffers(!lapsed);
  // Kept while selected, so the panel never shows without its chip.
  const offersOn = (offers.state.status === "done" && offers.state.data !== null) || view === "offers";
  const waiting = waitingOffers(offers.state.status === "done" ? offers.state.data : null).length;
  if (lapsed) {
    return (
      <>
        <Notice tone="warning" title={t("work.lapsedTitle")}>
          {t("work.lapsedBody")}
        </Notice>
        <Button label={t("work.applyAgain")} variant="secondary" onPress={() => router.push("/handyman")} />
        <MyWorkList />
      </>
    );
  }
  return (
    <>
      <FilterChips label={t("work.whichJobs")} options={views(offersOn, waiting)} value={view} onChange={onView} />
      {view === "available" ? (
        <>
          <PreferencesRow />
          <AvailableList />
        </>
      ) : view === "offers" ? (
        <MyOffers offers={offers} />
      ) : (
        <MyWorkList />
      )}
    </>
  );
}

/** The handyman's tab: open jobs to take, and the ones they hold. Only approved handymen get it; the page also guards itself. */
export default function WorkScreen() {
  const { t } = useT();
  // The Active job panel's "+N more" lands on My work; `at` makes a later tap count too.
  const { view: asked, at } = useLocalSearchParams<{ view?: string; at?: string }>();
  const [view, setView] = useState<WorkView>(asked === "mine" || asked === "offers" ? asked : "available");
  const [seen, setSeen] = useState(at);
  if (at !== seen) {
    setSeen(at);
    if (asked === "mine" || asked === "offers" || asked === "available") setView(asked);
  }
  const frame = (content: ReactNode) => (
    <Screen edges={["top", "left", "right"]}>
      <AppText variant="2xl" accessibilityRole="header">
        {t("nav.work")}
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
