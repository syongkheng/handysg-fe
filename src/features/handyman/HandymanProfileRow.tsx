import { useRouter } from "expo-router";
import { useSession } from "@/auth/SessionProvider";
import { useRequireAuth } from "@/auth/useRequireAuth";
import { LinkRow } from "@/features/settings/LinkRow";
import { SettingsGroup } from "@/features/settings/SettingsGroup";
import { APPLICATION_STATUS } from "./applicationStatus";
import { useHandymanApplications } from "./useHandymanApplications";

/**
 * Profile's way into /handyman. Guests are invited to apply and sent to log in first; customers see
 * the invitation or where their application stands; other account types see nothing.
 */
export function HandymanProfileRow() {
  const session = useSession();
  const router = useRouter();
  const requireAuth = useRequireAuth();
  const state = useHandymanApplications();
  if (session.status === "signedIn" && session.user.type !== "CUSTOMER") return null;

  const open = () => requireAuth("apply to be a handyman", () => router.push("/handyman"));
  // Invite only when we know there's no application: never while loading, or after a failed load.
  const applications = state.status === "done" ? state.applications : [];
  const invite = session.status === "guest" || (state.status === "done" && applications.length === 0);
  const value =
    state.status === "error" ? "Couldn’t load" : applications.length > 1 ? `${applications.length} trades` : applications[0] && APPLICATION_STATUS[applications[0].status].label;

  return (
    <SettingsGroup title="Handyman">
      <LinkRow label={invite ? "Apply to be a handyman" : "Handyman application"} value={invite ? undefined : value} onPress={open} />
    </SettingsGroup>
  );
}
