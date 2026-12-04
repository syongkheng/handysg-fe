import { useRouter } from "expo-router";
import { useSession } from "@/auth/SessionProvider";
import { useRequireAuth } from "@/auth/useRequireAuth";
import { TRADES } from "@/features/home/trades";
import { tradeName } from "@/features/jobs/jobFormat";
import { LinkRow } from "@/features/settings/LinkRow";
import { SettingsGroup } from "@/features/settings/SettingsGroup";
import { APPLICATION_STATUS } from "./applicationStatus";
import { useHandymanApplications } from "./useHandymanApplications";

/**
 * Profile's way into /handyman. Guests are invited to apply and sent to log in first; customers see
 * the invitation or a row per trade saying where that application stands; other account types see
 * nothing.
 */
export function HandymanProfileRows() {
  const session = useSession();
  const router = useRouter();
  const requireAuth = useRequireAuth();
  const state = useHandymanApplications();
  if (session.status === "signedIn" && session.user.type !== "CUSTOMER") return null;

  const open = () => requireAuth("apply to be a handyman", () => router.push("/handyman"));
  const applications = state.status === "done" ? state.applications : [];

  return (
    <SettingsGroup title="Handyman">
      {applications.length > 0 ? (
        TRADES.flatMap((t) => applications.filter((a) => a.trade === t.id)).map((a) => (
          <LinkRow key={a.trade} label={`${tradeName(a.trade)} application`} value={APPLICATION_STATUS[a.status].label} onPress={open} />
        ))
      ) : // Invite only when we know there's no application: never while loading, or after a failed load.
      session.status === "guest" || state.status === "done" ? (
        <LinkRow label="Apply to be a handyman" onPress={open} />
      ) : (
        <LinkRow label="Handyman application" value={state.status === "error" ? "Couldn’t load" : undefined} onPress={open} />
      )}
    </SettingsGroup>
  );
}
