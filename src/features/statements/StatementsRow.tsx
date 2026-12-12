import type { StatementSide } from "@/api/statements";
import { LinkRow } from "@/features/settings/LinkRow";
import { SettingsGroup } from "@/features/settings/SettingsGroup";
import { useT } from "@/i18n";
import { useStatementsOn } from "./useStatements";

/** Profile's (customer) and Wallet's (handyman) "Job statements" row: drawn only while the server has statements on. */
export function StatementsRow({ side }: { side: StatementSide }) {
  const { t } = useT();
  const on = useStatementsOn(side);
  if (!on) return null;
  return (
    <SettingsGroup title={t("statements.listTitle")}>
      <LinkRow label={t("statements.rowLabel")} href={side === "HANDYMAN" ? { pathname: "/statements", params: { role: "handyman" } } : "/statements"} />
    </SettingsGroup>
  );
}
