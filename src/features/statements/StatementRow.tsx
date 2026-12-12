import { useRouter } from "expo-router";
import { View } from "react-native";
import type { Statement, StatementSide } from "@/api/statements";
import { AppText, PressableCard } from "@/components";
import { tradeName } from "@/features/jobs/jobFormat";
import { money, useT } from "@/i18n";
import { space } from "@/theme";
import { stateText, statementDateText } from "./statementText";

/** One line per finished job: the trade, the date, the total and a small neutral payment state. Opens the statement. */
export function StatementRow({ statement, side }: { statement: Statement; side: StatementSide }) {
  const { t } = useT();
  const router = useRouter();
  const trade = tradeName(statement.trade);
  const date = statementDateText(statement);
  const total = money(statement.totalCents);
  const state = stateText(statement.paymentState, side);
  return (
    <PressableCard
      style={{ gap: space[1] }}
      accessibilityRole="link"
      accessibilityLabel={t("statements.rowA11y", { trade, date, total, state })}
      onPress={() => router.push({ pathname: "/statements/[jobId]", params: { jobId: statement.jobId, ...(side === "HANDYMAN" ? { role: "handyman" } : {}) } })}
    >
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline", columnGap: space[3], rowGap: space[1] }}>
        <AppText variant="md" weight={600}>
          {trade}
        </AppText>
        <AppText variant="md" weight={600}>
          {total}
        </AppText>
      </View>
      <AppText tone="textMuted">{date}</AppText>
      <AppText variant="sm" tone="textMuted">
        {state}
      </AppText>
    </PressableCard>
  );
}
