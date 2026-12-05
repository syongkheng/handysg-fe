import type { ReactNode } from "react";
import { AppText, Screen } from "@/components";
import { AvailableList } from "@/features/work/AvailableList";
import { WorkGate } from "@/features/work/WorkGate";

/** The handyman's tab. Only approved handymen get it; the page also guards itself. */
export default function WorkScreen() {
  const frame = (content: ReactNode) => (
    <Screen edges={["top", "left", "right"]}>
      <AppText variant="2xl" accessibilityRole="header">
        Work
      </AppText>
      {content}
    </Screen>
  );
  return <WorkGate frame={frame}>{frame(<AvailableList />)}</WorkGate>;
}
