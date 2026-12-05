import { LegalPage } from "@/features/legal/LegalPage";

/** The Terms inside the sign-up modal, so reading them keeps what has been typed. */
export default function RegisterTermsScreen() {
  return <LegalPage document="terms" parent="Create account" fallbackHref="/register" />;
}
