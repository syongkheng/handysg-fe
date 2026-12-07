import { useSession } from "@/auth/SessionProvider";
import { AppText, Screen } from "@/components";
import { GuestTab } from "@/features/auth/GuestTab";

export default function WalletScreen() {
  const session = useSession();
  if (session.status === "guest") return <GuestTab title="Wallet" reason="see your wallet" />;

  return (
    <Screen edges={["top", "left", "right"]}>
      <AppText variant="2xl" accessibilityRole="header">
        Wallet
      </AppText>
      <AppText tone="textMuted">HandySG doesn’t take payment in the app yet. Pay your handyman directly after the job is done.</AppText>
    </Screen>
  );
}
