import { useRouter } from "expo-router";
import { useSession } from "@/auth/SessionProvider";
import { useRequireAuth } from "@/auth/useRequireAuth";
import { LinkRow } from "@/features/settings/LinkRow";
import { SettingsGroup } from "@/features/settings/SettingsGroup";
import { APPLICATION_STATUS } from "./applicationStatus";
import { useHandymanApplication } from "./useHandymanApplication";

/**
 * Profile's way into /handyman. Guests are invited to apply and sent to log in first; customers see
 * the invitation or where their application stands; other account types see nothing.
 */
export function HandymanProfileRow() {
  const session = useSession();
  const router = useRouter();
  const requireAuth = useRequireAuth();
  const state = useHandymanApplication();
  if (session.status === "signedIn" && session.user.type !== "CUSTOMER") return null;

  const open = () => requireAuth("apply to be a handyman", () => router.push("/handyman"));
  // Invite only when we know there's no application: never while loading, or after a failed load.
  const invite = session.status === "guest" || (state.status === "done" && !state.application);
  const value =
    state.status === "error" ? "Couldn’t load" : state.status === "done" && state.application ? APPLICATION_STATUS[state.application.status].label : undefined;

  return (
    <SettingsGroup title="Handyman">
      <LinkRow label={invite ? "Apply to be a handyman" : "Handyman application"} value={invite ? undefined : value} onPress={open} />
    </SettingsGroup>
  );
}
