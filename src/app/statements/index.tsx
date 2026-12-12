import { useLocalSearchParams } from "expo-router";
import { AppBar, Screen } from "@/components";
import { SignedInOnly } from "@/features/account/SignedInOnly";
import { StatementList } from "@/features/statements/StatementList";
import { useT } from "@/i18n";
import { space } from "@/theme";

/**
 * Job statements (Profile for a customer, Wallet for a handyman, `?role=handyman`): every finished job's record, newest first.
 * Reached from a row that exists only while the server has statements on; with them off the list says so plainly.
 */
export default function StatementsScreen() {
  const { t } = useT();
  const { role } = useLocalSearchParams<{ role?: string }>();
  const handyman = role === "handyman";
  return (
    <Screen header={<AppBar title={t("statements.listTitle")} parent={handyman ? t("nav.wallet") : t("nav.profile")} fallbackHref={handyman ? "/wallet" : "/profile"} />} gap={space[6]}>
      <SignedInOnly reason="see your jobs">
        <StatementList side={handyman ? "HANDYMAN" : "CUSTOMER"} />
      </SignedInOnly>
    </Screen>
  );
}
