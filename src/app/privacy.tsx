import { useLocalSearchParams } from "expo-router";
import { useSettingsParent } from "@/features/age/useSettingsParent";
import { LegalPage } from "@/features/legal/LegalPage";

/** Privacy policy (interim), opened from Profile, the Data Usage Guide or the date of birth page. */
export default function PrivacyScreen() {
  // Breadcrumb: opened from the Data Usage Guide's link, or from settings. Only known values are shown.
  const { from } = useLocalSearchParams<{ from?: string }>();
  const settings = useSettingsParent();
  return <LegalPage document="privacy" {...settings} parent={from === "data-usage" ? "Data Usage Guide" : settings.parent} />;
}
