import { useRouter } from "expo-router";
import { AppBar, AppText, Button, Screen } from "@/components";

/** A sign-up step opened without what the earlier ones gather (deep link, or the app was reloaded mid-flow). */
export function StartAtLogin() {
  const router = useRouter();
  return (
    <Screen header={<AppBar title="Create account" parent="Log in" />}>
      <AppText tone="textMuted">Start by entering a username on the log-in screen.</AppText>
      <Button label="Go to log in" onPress={() => router.replace("/login")} />
    </Screen>
  );
}
