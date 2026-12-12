import { useLocalSearchParams } from "expo-router";
import { AppBar, AppText, Button, Screen, SkeletonList } from "@/components";
import { SignedInOnly } from "@/features/account/SignedInOnly";
import { Notice } from "@/features/auth/Notice";
import { StatementView } from "@/features/statements/StatementView";
import { useStatement } from "@/features/statements/useStatement";
import type { StatementSide } from "@/api/statements";
import { useT } from "@/i18n";
import { space } from "@/theme";

/** One job statement. `?role=handyman` reads the handyman's side; anything else is the customer's. */
export default function StatementScreen() {
  const { t } = useT();
  const { jobId, role } = useLocalSearchParams<{ jobId: string; role?: string }>();
  const handyman = role === "handyman";
  return (
    <Screen header={<AppBar title={t("statements.title")} parent={t("statements.listTitle")} fallbackHref={handyman ? { pathname: "/statements", params: { role: "handyman" } } : "/statements"} />} gap={space[6]}>
      <SignedInOnly reason="see your jobs">
        <Statement jobId={jobId} side={handyman ? "HANDYMAN" : "CUSTOMER"} />
      </SignedInOnly>
    </Screen>
  );
}

function Statement({ jobId, side }: { jobId: string; side: StatementSide }) {
  const { t } = useT();
  const { state, reload, replace } = useStatement(side, jobId);
  if (state.status === "loading") return <SkeletonList label={t("statements.loadingOne")} count={2} />;
  if (state.status === "missing") return <AppText tone="textMuted">{t("statements.unavailable")}</AppText>;
  if (state.status === "error") {
    return (
      <>
        <Notice title={t("statements.cantLoadOne")}>{state.message}</Notice>
        <Button label={t("common.tryAgain")} variant="secondary" onPress={reload} />
      </>
    );
  }
  return <StatementView statement={state.statement} side={side} onChange={replace} onStale={reload} />;
}
