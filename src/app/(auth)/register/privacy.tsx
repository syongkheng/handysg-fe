import { LegalPage } from "@/features/legal/LegalPage";

/** The privacy policy inside the sign-up modal, so reading it keeps what has been typed. */
export default function RegisterPrivacyScreen() {
  return <LegalPage document="privacy" parent="Create account" fallbackHref="/register" />;
}
