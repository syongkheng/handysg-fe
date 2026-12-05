import { useRouter } from "expo-router";
import { Fragment, type ReactNode } from "react";
import { useSession } from "@/auth/SessionProvider";
import { AppText, Button } from "@/components";
import { SignedInOnly } from "@/features/account/SignedInOnly";
import { Notice } from "@/features/auth/Notice";
import { handymanAccess } from "@/features/handyman/access";
import { useHandymanApplications } from "@/features/handyman/useHandymanApplications";

type Frame = (content: ReactNode) => ReactNode;

/**
 * Every Work page guards itself with this, so a deep link is safe: only a customer account with an
 * approved (or expired) trade, and no suspension, mounts the children (and so makes requests).
 * Anyone else is told why, inside `frame` (the page's own Screen). The API checks every request;
 * this only decides what shows. `whenSuspended` adds what a suspended handyman can still do here.
 */
export function WorkGate({ frame, children, whenSuspended }: { frame: Frame; children: ReactNode; whenSuspended?: ReactNode }) {
  const session = useSession();
  if (session.status !== "signedIn") return frame(<SignedInOnly reason="see open jobs">{null}</SignedInOnly>);
  if (session.user.type !== "CUSTOMER") return frame(<AppText tone="textMuted">This account can’t take jobs.</AppText>);
  return (
    <WorkersOnly key={session.user.publicId} frame={frame} whenSuspended={whenSuspended}>
      {children}
    </WorkersOnly>
  );
}

function WorkersOnly({ frame, children, whenSuspended }: { frame: Frame; children: ReactNode; whenSuspended?: ReactNode }) {
  const router = useRouter();
  const state = useHandymanApplications();
  if (state.status === "loading") return frame(<AppText tone="textMuted">Checking your approval…</AppText>);
  if (state.status === "error") {
    return frame(
      <>
        <Notice title="Couldn’t check your approval">{state.message}</Notice>
        <Button label="Try again" variant="secondary" onPress={state.reload} />
      </>,
    );
  }
  const access = handymanAccess(state.applications);
  if (access === "approved" || access === "lapsed") return <Fragment>{children}</Fragment>;
  if (access === "suspended") {
    return frame(
      <>
        <Notice tone="warning" title="Your handyman access is suspended">
          You can’t take or work on jobs for now.
        </Notice>
        <Button label="See why" onPress={() => router.push("/handyman")} />
        {whenSuspended}
      </>,
    );
  }
  return frame(
    <>
      <AppText tone="textMuted">Work is for approved handymen. Once an application is approved, open jobs show up here.</AppText>
      <Button label={state.applications.length ? "View your application" : "Apply to be a handyman"} onPress={() => router.push("/handyman")} />
    </>,
  );
}
