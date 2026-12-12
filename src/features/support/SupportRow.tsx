import { LinkRow } from "@/features/settings/LinkRow";
import { SettingsGroup } from "@/features/settings/SettingsGroup";
import { useT } from "@/i18n";
import { useSupportOn } from "./useSupportOptions";

/** Profile's (and a handyman's Wallet) "Contact support" row: drawn only while the server has support on. */
export function SupportRow() {
  const { t } = useT();
  const on = useSupportOn();
  if (!on) return null;
  return (
    <SettingsGroup title={t("support.title")}>
      <LinkRow label={t("support.rowLabel")} href="/support" />
    </SettingsGroup>
  );
}
