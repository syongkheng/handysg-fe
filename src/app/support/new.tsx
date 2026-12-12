import { useLocalSearchParams } from "expo-router";
import { AppBar, Screen } from "@/components";
import { SignedInOnly } from "@/features/account/SignedInOnly";
import { NewRequest } from "@/features/support/NewRequest";
import { useT } from "@/i18n";
import { space } from "@/theme";

/** A new request. `?category=PAYMENT_RECORD&jobId=…` (from a statement) starts with those filled in; the person can change or remove them. */
export default function NewSupportRequestScreen() {
  const { t } = useT();
  const { category, jobId } = useLocalSearchParams<{ category?: string; jobId?: string }>();
  return (
    <Screen header={<AppBar title={t("support.new.title")} parent={t("support.title")} fallbackHref="/support" />} gap={space[6]} keyboardInsets>
      <SignedInOnly reason="contact support">
        <NewRequest category={category} jobId={jobId} />
      </SignedInOnly>
    </Screen>
  );
}
