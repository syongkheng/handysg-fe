import { useRouter } from "expo-router";
import type { StatementSide } from "@/api/statements";
import { TextLink } from "@/components";
import { useT } from "@/i18n";
import { useStatementsOn } from "./useStatements";

/**
 * "Job statement" on a done or completed job's page. Drawn only while the server has statements on; a job with no
 * approved quote simply opens "This statement isn't available".
 */
export function StatementLink({ side, jobId, status }: { side: StatementSide; jobId: string; status: string }) {
  const { t } = useT();
  const router = useRouter();
  const on = useStatementsOn(side);
  if (!on || (status !== "DONE" && status !== "COMPLETED")) return null;
  return (
    <TextLink
      label={t("statements.title")}
      icon="chevronRight"
      spread
      onPress={() => router.push({ pathname: "/statements/[jobId]", params: { jobId, ...(side === "HANDYMAN" ? { role: "handyman" } : {}) } })}
    />
  );
}
