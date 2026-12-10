import { useLocalSearchParams } from "expo-router";
import { useT } from "@/i18n";
import { HelpPage } from "@/features/help/HelpPage";
import { useSettingsParent } from "@/features/age/useSettingsParent";

/** Help and safety: opened from Profile, or from a job page (`?job=<id>`, so Back returns to that job). */
export default function HelpScreen() {
  const { t } = useT();
  const { job } = useLocalSearchParams<{ job?: string }>();
  const settings = useSettingsParent();
  if (job) return <HelpPage parent={t("jobs.title")} fallbackHref={{ pathname: "/job/[id]", params: { id: job } }} />;
  return <HelpPage {...settings} />;
}
