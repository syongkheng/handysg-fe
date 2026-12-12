import { AppBar, Screen } from "@/components";
import { SignedInOnly } from "@/features/account/SignedInOnly";
import { SupportList } from "@/features/support/SupportList";
import { useT } from "@/i18n";
import { space } from "@/theme";

/** Contact support: my requests, newest first. Reached from a row that exists only while the server has support on. */
export default function SupportScreen() {
  const { t } = useT();
  return (
    <Screen header={<AppBar title={t("support.title")} parent={t("nav.profile")} fallbackHref="/profile" />} gap={space[6]}>
      <SignedInOnly reason="contact support">
        <SupportList />
      </SignedInOnly>
    </Screen>
  );
}
