import { useSession } from "@/auth/SessionProvider";
import { AppBar, AppText, Button, Screen } from "@/components";
import { SignedInOnly } from "@/features/account/SignedInOnly";
import { Notice } from "@/features/auth/Notice";
import { ApplicationView } from "@/features/handyman/ApplicationView";
import { useHandymanApplication } from "@/features/handyman/useHandymanApplication";
import { space } from "@/theme";

/**
 * Apply to be a handyman, or see how that application is going. Opened from Profile. Only customer
 * accounts can apply; a guest (deep link) is asked to log in.
 */
export default function HandymanScreen() {
  const session = useSession();
  // Keyed by account, so nothing typed or shown carries over to another one.
  if (session.status === "signedIn" && session.user.type === "CUSTOMER") return <CustomerApplication key={session.user.publicId} />;
  return (
    <Screen header={<HandymanBar title="Apply to be a handyman" />} gap={space[6]}>
      <SignedInOnly reason="apply to be a handyman">
        <Notice tone="info" title="Customer accounts only">
          Only customer accounts can apply to be a handyman.
        </Notice>
      </SignedInOnly>
    </Screen>
  );
}

function HandymanBar({ title }: { title: string }) {
  return <AppBar title={title} parent="Profile" fallbackHref="/profile" />;
}

function CustomerApplication() {
  const state = useHandymanApplication();
  const application = state.status === "done" ? state.application : undefined;

  return (
    <Screen header={<HandymanBar title={application === null ? "Apply to be a handyman" : "Handyman application"} />} gap={space[6]}>
      {state.status === "loading" ? <AppText tone="textMuted">Loading your application…</AppText> : null}
      {state.status === "error" ? (
        <>
          <Notice title="Couldn’t load your application">{state.message}</Notice>
          <Button label="Try again" variant="secondary" onPress={state.reload} />
        </>
      ) : null}
      {application === null ? <AppText tone="textMuted">You haven’t applied to be a handyman yet.</AppText> : null}
      {application ? <ApplicationView application={application} /> : null}
    </Screen>
  );
}
