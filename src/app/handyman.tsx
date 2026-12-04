import { useState } from "react";
import { useSession } from "@/auth/SessionProvider";
import { AppBar, AppText, Button, Screen } from "@/components";
import { SignedInOnly } from "@/features/account/SignedInOnly";
import { Notice } from "@/features/auth/Notice";
import { ApplicationView } from "@/features/handyman/ApplicationView";
import { ApplyForm } from "@/features/handyman/ApplyForm";
import { useHandymanApplication } from "@/features/handyman/useHandymanApplication";
import type { TradeId } from "@/features/home/trades";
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
  const [reapplying, setReapplying] = useState(false);
  /** The last submission the server refused with a 409. */
  const [conflict, setConflict] = useState<{ trade: TradeId; message: string }>();
  const applyingAgain = reapplying && !!application?.canReapply;
  const showForm = application === null || applyingAgain;

  return (
    <Screen header={<HandymanBar title={showForm ? "Apply to be a handyman" : "Handyman application"} />} gap={space[6]}>
      {/* Worded once the reloaded answer says whether that trade is in fact held. */}
      {conflict && state.status === "done" ? (
        application?.trade === conflict.trade && (application.status === "PENDING" || application.status === "APPROVED") ? (
          <Notice tone="info" title="You’ve already applied for this trade" />
        ) : (
          <Notice title="Couldn’t send your application">{conflict.message}</Notice>
        )
      ) : null}
      {state.status === "loading" ? <AppText tone="textMuted">Loading your application…</AppText> : null}
      {state.status === "error" ? (
        <>
          <Notice title="Couldn’t load your application">{state.message}</Notice>
          <Button label="Try again" variant="secondary" onPress={state.reload} />
        </>
      ) : null}
      {showForm ? (
        <ApplyForm
          initial={applyingAgain ? application : undefined}
          onApplied={(sent) => {
            state.save(sent);
            setReapplying(false);
            setConflict(undefined);
          }}
          onConflict={(trade, message) => {
            // Something we didn't know about: show what the server has instead of the form.
            setConflict({ trade, message });
            setReapplying(false);
            state.reload();
          }}
        />
      ) : null}
      {application && !applyingAgain ? (
        <ApplicationView
          application={application}
          onReapply={() => {
            setConflict(undefined);
            setReapplying(true);
          }}
        />
      ) : null}
    </Screen>
  );
}
