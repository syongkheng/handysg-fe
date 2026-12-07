import { useLocalSearchParams } from "expo-router";
import { useSettingsParent } from "@/features/age/useSettingsParent";
import { LegalPage } from "@/features/legal/LegalPage";

/** Privacy policy (interim), opened from Profile, the Data Usage Guide or the date of birth page. */
export default function PrivacyScreen() {
  // Breadcrumb: opened from the Data Usage Guide's link, or from settings. Only known values are shown.
  const { from } = useLocalSearchParams<{ from?: string }>();
  const settings = useSettingsParent();
  const back = from === "data-usage" ? ({ parent: "Data Usage Guide", fallbackHref: "/data-usage" } as const) : settings;
  return <LegalPage document="privacy" {...back} />;
}
