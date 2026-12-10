import { AppText } from "@/components";

/** The Wallet tab for everyone who has no earnings to show: the app takes no money. */
export function WalletNote() {
  return <AppText tone="textMuted">HandySG doesn’t take payment in the app yet. Pay your handyman directly after the job is done.</AppText>;
}
