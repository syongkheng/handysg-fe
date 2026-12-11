import { useLocalSearchParams } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { View } from "react-native";
import { adminErrorMessage, isAccessRefused } from "@/api/admin";
import { adminJobsApi, type AdminJobDetail } from "@/api/adminJobs";
import { ApiError } from "@/api/ApiError";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppBar, AppText, Button, Card, Screen, Section, StatusPill } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { AdminLoadState } from "@/features/admin/AdminLoadState";
import { AdminOnly } from "@/features/admin/AdminOnly";
import { AdminRow } from "@/features/admin/AdminRow";
import { adminJobPill, eventLine, personName, reportPill } from "@/features/admin/adminWording";
import { CloseJob } from "@/features/admin/CloseJob";
import { useAdminData } from "@/features/admin/useAdminData";
import { Notice } from "@/features/auth/Notice";
import { Detail } from "@/features/handyman/Detail";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { formatFee, formatPostedAt, formatWhen, tradeName, whenLabel } from "@/features/jobs/jobFormat.en";
import { inEnglish } from "@/i18n";
import { categoryTitle } from "@/features/report/categories";
import { useOpenOnce } from "@/hooks/useOpenOnce";
import { space } from "@/theme";

const QUOTE_STATE = { PENDING: "Not answered yet", APPROVED: "Approved", DECLINED: "Declined", SUPERSEDED: "Replaced", WITHDRAWN: "Withdrawn" } as const;

/** One job as staff see it: no address. Closing a stuck job and recording a finished one as checked. */
export default function AdminJobScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Screen header={<AppBar title="Job" parent="Admin" fallbackHref="/admin" />} gap={space[6]} keyboardInsets>
      <AdminOnly>
        <Job key={id} id={id ?? ""} />
      </AdminOnly>
    </Screen>
  );
}

function Job({ id }: { id: string }) {
  const open = useOpenOnce();
  const { data, failure, reload, apply, fail } = useAdminData(useCallback((token: string | null, signal: AbortSignal) => adminJobsApi.job(id, token, signal), [id]));
  const state = <AdminLoadState what="job" loaded={!!data} failure={failure} reload={reload} />;
  if (!data) return state;
  const pill = adminJobPill(data);

  return (
    <>
      {state}
      <View style={{ gap: space[3] }}>
        <StatusPill label={pill.label} tone={pill.tone} icon={pill.icon} />
        <AppText variant="2xl" accessibilityRole="header">
          {`${tradeName(data.trade)} job`}
        </AppText>
        <AppText tone="textMuted">{`Posted ${formatPostedAt(data.createdAt)}`}</AppText>
      </View>

      <Card>
        <Detail label="Customer" value={personName(data.customer)} />
        <Detail label="Handyman" value={data.handyman ? `${data.handyman.username}${data.handyman.suspended ? " (suspended)" : ""}` : data.status === "OPEN" ? "No one yet" : "None, or account deleted"} />
        <Detail label="When" value={whenLabel(data)} />
        <Detail label="Area" value={data.area} />
        <Detail label="Call-out fee" value={formatFee(data.callOutFeeCents)} />
      </Card>

      <Section title="The problem">
        <Card>
          <AppText>{data.description || "No description."}</AppText>
        </Card>
      </Section>

      {data.reports.length ? (
        <Section title="Reports">
          {data.reports.map((r) => {
            const p = reportPill(r.status);
            // Each side picks from its own wording, so the title and who sent it go together.
            const title = inEnglish(() => categoryTitle(r.category, r.reporterRole));
            const meta = `From the ${r.reporterRole === "HANDYMAN" ? "handyman" : "customer"} · ${formatWhen(r.createdAt)}`;
            return (
              <AdminRow key={r.id} title={title} meta={meta} label={`Report: ${title}. ${meta}. ${p.label}`} onPress={() => open({ pathname: "/admin/report/[id]", params: { id: r.id } })}>
                <StatusPill label={p.label} tone={p.tone} icon={p.icon} />
              </AdminRow>
            );
          })}
        </Section>
      ) : null}

      {data.quotes.length ? (
        <Section title="Quotes">
          <Card>
            {data.quotes.map((q) => (
              <Detail key={q.id} label={`${QUOTE_STATE[q.status]} · ${formatWhen(q.createdAt)}`} value={`${formatFee(q.totalCents)}${q.note ? ` · “${q.note}”` : ""}`} />
            ))}
          </Card>
        </Section>
      ) : null}

      <Section title="History">
        <Card>
          {data.events.length === 0 ? <AppText tone="textMuted">Nothing has happened yet.</AppText> : null}
          {data.events.map((e, i) => (
            <Detail key={i} label={formatWhen(e.at)} value={`${eventLine(e)}${e.note ? ` · “${e.note}”` : ""}`} />
          ))}
        </Card>
      </Section>

      {data.verifiedAt ? (
        <Notice tone="success" title="Checked, no issues">
          {`Recorded ${formatWhen(data.verifiedAt)}.`}
        </Notice>
      ) : null}
      {data.actions.includes("VERIFY") ? <Verify id={data.id} onVerified={apply} reload={reload} fail={fail} /> : null}
      {data.actions.includes("CLOSE") ? <CloseJob job={data} onClosed={apply} reload={reload} fail={fail} /> : null}
    </>
  );
}

function Verify({ id, onVerified, reload, fail }: { id: string; onVerified: (job: AdminJobDetail) => void; reload: () => void; fail: (e: unknown) => void }) {
  const { getAccessToken } = useSessionActions();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const inFlight = useRef(false);

  async function send() {
    setConfirming(false);
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(undefined);
    try {
      onVerified(await adminJobsApi.verify(id, getAccessToken()));
    } catch (e) {
      if (isAccessRefused(e) || (e instanceof ApiError && e.httpStatus === 404)) fail(e);
      else {
        setError(adminErrorMessage(e));
        if (e instanceof ApiError && e.httpStatus === 409) reload();
      }
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      {error ? <Notice title="Couldn’t record it">{error}</Notice> : null}
      <Button label="Mark as checked" onPress={() => setConfirming(true)} loading={busy} />
      <DangerDialog
        visible={confirming}
        tone="primary"
        armDelayMs={CONFIRM_ARM_MS}
        title="Mark this job as checked?"
        message="It records that you looked at this finished job and found no issues. This can’t be undone in the app."
        confirmLabel="Yes, mark it checked"
        cancelLabel="Not yet"
        onConfirm={() => void send()}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}
