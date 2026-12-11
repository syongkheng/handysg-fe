import { AppText } from "@/components";
import { useT } from "@/i18n";

/** The Wallet tab for everyone who has no earnings to show: the app takes no money. */
export function WalletNote() {
  const { t } = useT();
  return <AppText tone="textMuted">{t("handyman.wallet.note")}</AppText>;
}
