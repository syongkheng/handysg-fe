import { useLocalSearchParams } from "expo-router";
import { HelpPage } from "@/features/help/HelpPage";
import { useSettingsParent } from "@/features/age/useSettingsParent";

/** Help and safety: opened from Profile, or from a job page (`?job=<id>`, so Back returns to that job). */
export default function HelpScreen() {
  const { job } = useLocalSearchParams<{ job?: string }>();
  const settings = useSettingsParent();
  if (job) return <HelpPage parent="Job details" fallbackHref={{ pathname: "/job/[id]", params: { id: job } }} />;
  return <HelpPage {...settings} />;
}
