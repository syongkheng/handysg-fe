import { useSettingsParent } from "@/features/age/useSettingsParent";
import { LegalPage } from "@/features/legal/LegalPage";

/** Terms and Conditions (interim), opened from Profile or the date of birth page. */
export default function TermsScreen() {
  return <LegalPage document="terms" {...useSettingsParent()} />;
}
