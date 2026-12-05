import { useState, type ReactNode } from "react";
import { AppText, FilterChips, Screen } from "@/components";
import { AvailableList } from "@/features/work/AvailableList";
import { MyWorkList } from "@/features/work/MyWorkList";
import { WorkGate } from "@/features/work/WorkGate";

type WorkView = "available" | "mine";
const VIEWS: readonly { value: WorkView; label: string }[] = [
  { value: "available", label: "Available" },
  { value: "mine", label: "My work" },
];

/** The handyman's tab: open jobs to take, and the ones they hold. Only approved handymen get it; the page also guards itself. */
export default function WorkScreen() {
  const [view, setView] = useState<WorkView>("available");
  const frame = (content: ReactNode) => (
    <Screen edges={["top", "left", "right"]}>
      <AppText variant="2xl" accessibilityRole="header">
        Work
      </AppText>
      {content}
    </Screen>
  );
  return (
    <WorkGate frame={frame}>
      {frame(
        <>
          <FilterChips label="Which jobs" options={VIEWS} value={view} onChange={setView} />
          {view === "available" ? <AvailableList /> : <MyWorkList />}
        </>,
      )}
    </WorkGate>
  );
}
