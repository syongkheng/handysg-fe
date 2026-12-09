import { useState } from "react";
import type { HandymanApplication } from "@/api/handyman";
import { useSession } from "@/auth/SessionProvider";
import { AppBar, AppText, Button, Screen } from "@/components";
import { SignedInOnly } from "@/features/account/SignedInOnly";
import { Notice } from "@/features/auth/Notice";
import { ApplicationView } from "@/features/handyman/ApplicationView";
import { ApplyForm } from "@/features/handyman/ApplyForm";
import { openTrades } from "@/features/handyman/applyRules";
import { useHandymanApplications } from "@/features/handyman/useHandymanApplications";
import { TRADES, type TradeId } from "@/features/home/trades";
import { HeldJobs } from "@/features/work/HeldJobs";
import { space } from "@/theme";

/**
 * Apply to be a handyman, one trade at a time, and see how each application is going. Opened from Profile. Only customer
 * accounts can apply; a guest (deep link) is asked to log in.
 */
export default function HandymanScreen() {
  const session = useSession();
  // Keyed by account, so nothing typed or shown carries over to another one.
  if (session.status === "signedIn" && session.user.type === "CUSTOMER") return <CustomerApplications key={session.user.publicId} />;
  return (
    <Screen keyboardInsets header={<HandymanBar title="Apply to be a handyman" />} gap={space[6]}>
      <SignedInOnly reason="apply to be a handyman">
        <Notice tone="info" title="Customer accounts only">
          Only customer accounts can apply to be a handyman.
        </Notice>
      </SignedInOnly>
    </Screen>
  );
}

function SuspendedNotice({ applications }: { applications: readonly HandymanApplication[] }) {
  const suspended = applications.find((a) => a.suspended);
  if (!suspended) return null;
  return (
    <Notice tone="warning" title="Your handyman access is suspended">
      {suspended.suspendReason ? <AppText variant="sm">{`Reason from HandySG: “${suspended.suspendReason}”`}</AppText> : null}
      <AppText variant="sm">You can’t take or work on jobs for now. You can still book help as a customer.</AppText>
    </Notice>
  );
}

function HandymanBar({ title }: { title: string }) {
  return <AppBar title={title} parent="Profile" fallbackHref="/profile" />;
}

function CustomerApplications() {
  const state = useHandymanApplications();
  const applications = state.status === "done" ? state.applications : undefined;
  /** Set while the form is open; `trade` is the one "Apply again" was pressed for. */
  const [form, setForm] = useState<{ trade?: TradeId }>();
  /** The last submission the server refused with a 409. */
  const [conflict, setConflict] = useState<{ trade: TradeId; message: string }>();
  // With nothing applied for, the page is the form. Opened as state, so a refresh that finds an
  // application doesn't close it and lose what was entered.
  if (applications?.length === 0 && !form) setForm({});
  const held = applications?.some((a) => a.trade === conflict?.trade && (a.status === "PENDING" || a.status === "APPROVED"));

  function openForm(trade?: TradeId) {
    setConflict(undefined);
    setForm({ trade });
  }

  return (
    <Screen keyboardInsets header={<HandymanBar title={applications && form ? "Apply to be a handyman" : "Handyman applications"} />} gap={space[6]}>
      {/* Worded once the reloaded answer says whether that trade is in fact held. */}
      {conflict && applications ? (
        held ? (
          <Notice tone="info" title="You’ve already applied for this trade" />
        ) : (
          <Notice title="Couldn’t send your application">{conflict.message}</Notice>
        )
      ) : null}
      {state.status === "loading" ? <AppText tone="textMuted">Loading your applications…</AppText> : null}
      {state.status === "error" ? (
        <>
          <Notice title="Couldn’t load your applications">{state.message}</Notice>
          <Button label="Try again" variant="secondary" onPress={state.reload} />
        </>
      ) : null}
      {applications && form ? (
        <ApplyForm
          applications={applications}
          initialTrade={form.trade}
          onBack={applications.length > 0 ? () => setForm(undefined) : undefined}
          onApplied={(sent) => {
            state.save(sent);
            setForm(undefined);
            setConflict(undefined);
          }}
          onConflict={(trade, message) => {
            // Something we didn't know about: show what the server has instead of the form.
            setConflict({ trade, message });
            setForm(undefined);
            state.reload();
          }}
        />
      ) : null}
      {applications && !form ? (
        <>
          <SuspendedNotice applications={applications} />
          {applications.some((a) => a.suspended) ? <HeldJobs /> : null}
          {TRADES.flatMap((t) => applications.filter((a) => a.trade === t.id)).map((a) => (
            <ApplicationView key={a.trade} application={a} onReapply={() => openForm(a.trade)} />
          ))}
          {openTrades(applications).length > 0 ? <Button label="Apply for another trade" onPress={() => openForm()} /> : null}
        </>
      ) : null}
    </Screen>
  );
}
