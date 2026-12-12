import { View } from "react-native";
import type { StatementSide } from "@/api/statements";
import { AppText, Button, EmptyState, SkeletonList } from "@/components";
import { Notice } from "@/features/auth/Notice";
import { useT } from "@/i18n";
import { space } from "@/theme";
import { StatementRow } from "./StatementRow";
import { useStatements } from "./useStatements";

/** The list of job statements, newest first, with "Show more" for the next page. Says so plainly when the server has statements off. */
export function StatementList({ side }: { side: StatementSide }) {
  const { t } = useT();
  const list = useStatements(side);
  if (list.status === "loading") return <SkeletonList label={t("statements.loading")} count={3} />;
  if (list.status === "error") {
    return (
      <>
        <Notice title={t("statements.cantLoad")}>{list.message}</Notice>
        <Button label={t("common.tryAgain")} variant="secondary" onPress={list.reload} />
      </>
    );
  }
  if (list.items === null) return <AppText tone="textMuted">{t("statements.off")}</AppText>;
  if (list.items.length === 0) {
    return (
      <EmptyState icon="clipboardCheck" title={t("statements.emptyTitle")}>
        {t("statements.emptyBody")}
      </EmptyState>
    );
  }
  return (
    <>
      <View style={{ gap: space[1] }}>
        <AppText tone="textMuted">{t("statements.listIntro")}</AppText>
        <AppText variant="sm" tone="textMuted">
          {t("statements.listIntro2")}
        </AppText>
      </View>
      {list.refreshError ? <Notice title={t("statements.cantLoad")}>{list.refreshError}</Notice> : null}
      <View style={{ gap: space[3] }}>
        {list.items.map((s) => (
          <StatementRow key={s.jobId} statement={s} side={side} />
        ))}
      </View>
      {list.moreError ? <Notice title={t("statements.cantLoad")}>{list.moreError}</Notice> : null}
      {list.next ? <Button label={t("statements.more")} accessibilityLabel={t("statements.moreA11y")} variant="secondary" onPress={list.more} loading={list.loadingMore} /> : null}
    </>
  );
}
