import { useLocalSearchParams } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { View } from "react-native";
import { adminErrorMessage, isAccessRefused } from "@/api/admin";
import { adminJobsApi, ADMIN_NOTE_MAX, ADMIN_NOTE_MIN, type AdminReportDetail } from "@/api/adminJobs";
import { ApiError } from "@/api/ApiError";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppBar, AppText, Button, Card, Screen, Section, StatusPill, TextField } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { AdminLoadState } from "@/features/admin/AdminLoadState";
import { AdminOnly } from "@/features/admin/AdminOnly";
import { personName, reportPill } from "@/features/admin/adminWording";
import { useAdminData } from "@/features/admin/useAdminData";
import { Notice } from "@/features/auth/Notice";
import { Detail } from "@/features/handyman/Detail";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { formatPostedAt, tradeName } from "@/features/jobs/jobFormat.en";
import { visibleText } from "@/features/jobs/visibleText";
import { inEnglish } from "@/i18n";
import { categoryTitle } from "@/features/report/categories";
import { useOpenOnce } from "@/hooks/useOpenOnce";
import { space } from "@/theme";

/** One problem report, and resolving it with an internal note. */
export default function AdminReportScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Screen header={<AppBar title="Report" parent="Admin" fallbackHref="/admin" />} gap={space[6]} keyboardInsets>
      <AdminOnly>
        <Report key={id} id={id ?? ""} />
      </AdminOnly>
    </Screen>
  );
}

function Report({ id }: { id: string }) {
  const open = useOpenOnce();
  const { data, failure, reload, apply, fail } = useAdminData(useCallback((token: string | null, signal: AbortSignal) => adminJobsApi.report(id, token, signal), [id]));
  const state = <AdminLoadState what="report" loaded={!!data} failure={failure} reload={reload} />;
  if (!data) return state;
  const pill = reportPill(data.status);

  return (
    <>
      {state}
      <View style={{ gap: space[3] }}>
        <StatusPill label={pill.label} tone={pill.tone} icon={pill.icon} />
        <AppText variant="2xl" accessibilityRole="header">
          {inEnglish(() => categoryTitle(data.category, data.reporterRole))}
        </AppText>
        <AppText tone="textMuted">{`${tradeName(data.trade)} job · sent ${formatPostedAt(data.createdAt)}`}</AppText>
      </View>

      <Section title="What happened">
        <Card>
          <AppText tone={data.details ? "text" : "textMuted"}>{data.details ?? "Removed: the person who reported it deleted their account."}</AppText>
        </Card>
      </Section>

      <Card>
        <Detail label={`From the ${data.reporterRole.toLowerCase()}`} value={personName(data.reporter)} />
        <Detail label="About" value={personName(data.other)} />
      </Card>
      <Button label="View the job" variant="secondary" onPress={() => open({ pathname: "/admin/job/[id]", params: { id: data.jobId } })} />

      {data.status === "RESOLVED" ? (
        <Section title="Resolution">
          <Card>
            <AppText>{data.resolutionNote ?? "No note."}</AppText>
            {data.resolvedAt ? <AppText variant="xs" tone="textMuted">{`Resolved ${formatPostedAt(data.resolvedAt)}`}</AppText> : null}
          </Card>
        </Section>
      ) : (
        <Resolve id={data.id} onResolved={apply} fail={fail} />
      )}
    </>
  );
}

function Resolve({ id, onResolved, fail }: { id: string; onResolved: (r: AdminReportDetail) => void; fail: (e: unknown) => void }) {
  const { getAccessToken } = useSessionActions();
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const inFlight = useRef(false);
  const short = visibleText(note).length < ADMIN_NOTE_MIN;

  async function send() {
    setConfirming(false);
    if (short || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(undefined);
    try {
      onResolved(await adminJobsApi.resolve(id, note.trim(), getAccessToken()));
    } catch (e) {
      if (isAccessRefused(e) || (e instanceof ApiError && e.httpStatus === 404)) fail(e);
      else setError(adminErrorMessage(e));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <Section title="Resolve">
      <Card>
        <TextField
          label="Resolution note"
          value={note}
          onChangeText={(t) => setNote(t.slice(0, ADMIN_NOTE_MAX))}
          multiline
          maxLength={ADMIN_NOTE_MAX}
          editable={!busy}
          helper={`For staff. The person who reported sees it only if they export their data. ${note.length}/${ADMIN_NOTE_MAX}`}
          error={tried && short ? `Write at least ${ADMIN_NOTE_MIN} characters.` : undefined}
        />
        <Button
          label="Mark as resolved"
          loading={busy}
          onPress={() => {
            setTried(true);
            if (!short) setConfirming(true);
          }}
        />
      </Card>
      {error ? <Notice title="Couldn’t resolve it">{error}</Notice> : null}
      <DangerDialog
        visible={confirming}
        tone="primary"
        armDelayMs={CONFIRM_ARM_MS}
        title="Resolve this report?"
        message="Your note is saved with it. This can’t be undone in the app."
        confirmLabel="Yes, resolve it"
        cancelLabel="Not yet"
        onConfirm={() => void send()}
        onCancel={() => setConfirming(false)}
      />
    </Section>
  );
}
