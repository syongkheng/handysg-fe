import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import type { HandymanApplication } from "@/api/handyman";
import { useSession } from "@/auth/SessionProvider";
import { AppBar, AppText, Button, Screen } from "@/components";
import { SignedInOnly } from "@/features/account/SignedInOnly";
import { Notice } from "@/features/auth/Notice";
import { ApplicationView } from "@/features/handyman/ApplicationView";
import { ApplyForm } from "@/features/handyman/ApplyForm";
import { openTrades } from "@/features/handyman/applyRules";
import { groupByTrade } from "@/features/handyman/tradeLicences";
import { useHandymanApplications } from "@/features/handyman/useHandymanApplications";
import { TRADES, type TradeId } from "@/features/home/trades.en";
import { tradeName } from "@/features/jobs/jobFormat.en";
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
  // Opened as /handyman?renew=plumber from a licence's page: straight to its renewal form.
  const { renew } = useLocalSearchParams<{ renew?: string }>();
  const renewTrade = TRADES.find((t) => t.id.toLowerCase() === String(renew ?? "").toLowerCase())?.id;
  /** Set while the form is open; `trade` is the one "Apply again" or "Renew licence" was pressed for. */
  const [form, setForm] = useState<{ trade?: TradeId; renew?: boolean } | undefined>(renewTrade ? { trade: renewTrade, renew: true } : undefined);
  /** The last submission the server refused with a 409. */
  const [conflict, setConflict] = useState<{ trade: TradeId; message: string; renew?: boolean }>();
  // With nothing applied for, the page is the form. Opened as state, so a refresh that finds an
  // application doesn't close it and lose what was entered.
  if (applications?.length === 0 && !form) setForm({});
  // Not for a renewal, whose 409 has its own words (outside the window, or nothing to renew).
  const held = !conflict?.renew && applications?.some((a) => a.trade === conflict?.trade && (a.status === "PENDING" || a.status === "APPROVED"));

  const barTitle = applications && form ? (form.renew && form.trade ? `Renew your ${tradeName(form.trade).toLowerCase()} licence` : "Apply to be a handyman") : "Handyman applications";

  function openForm(trade?: TradeId, renewing = false) {
    setConflict(undefined);
    setForm({ trade, renew: renewing });
  }

  return (
    <Screen keyboardInsets header={<HandymanBar title={barTitle} />} gap={space[6]}>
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
          renew={form.renew}
          onBack={applications.length > 0 ? () => setForm(undefined) : undefined}
          onApplied={(sent) => {
            state.save(sent);
            // A renewal changes the licence's own row too (renewal pending): ask again.
            if (form.renew) void state.refresh();
            setForm(undefined);
            setConflict(undefined);
          }}
          onConflict={(trade, message) => {
            // Something we didn't know about: show what the server has instead of the form.
            setConflict({ trade, message, renew: form.renew });
            setForm(undefined);
            state.reload();
          }}
        />
      ) : null}
      {applications && !form ? (
        <>
          <SuspendedNotice applications={applications} />
          {applications.some((a) => a.suspended) ? <HeldJobs /> : null}
          {groupByTrade(applications).map(({ trade, main, renewal }) => {
            const licence = main ?? renewal!;
            return (
              <ApplicationView
                key={trade}
                application={licence}
                renewal={main ? renewal : undefined}
                onReapply={() => openForm(trade)}
                onRenew={() => openForm(trade, true)}
              />
            );
          })}
          {openTrades(applications).length > 0 ? <Button label="Apply for another trade" onPress={() => openForm()} /> : null}
        </>
      ) : null}
    </Screen>
  );
}
