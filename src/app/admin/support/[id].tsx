import { useLocalSearchParams } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { View } from "react-native";
import { adminErrorMessage, isAccessRefused } from "@/api/admin";
import { ADMIN_SUPPORT_TEXT_MAX, adminSupportApi, type AdminSupportDetail } from "@/api/adminSupport";
import { ApiError } from "@/api/ApiError";
import type { SupportMessage } from "@/api/support";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppBar, AppText, Button, Card, Screen, Section, StatusPill, TextField } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { AdminLoadState } from "@/features/admin/AdminLoadState";
import { AdminOnly } from "@/features/admin/AdminOnly";
import { AGED_LABEL, PRIORITY_LABEL, supportCategory, supportPill, supportWho } from "@/features/admin/supportWording";
import { useAdminData } from "@/features/admin/useAdminData";
import { Notice } from "@/features/auth/Notice";
import { Detail } from "@/features/handyman/Detail";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { formatPostedAt, formatWhen, tradeName } from "@/features/jobs/jobFormat.en";
import { visibleText } from "@/features/jobs/visibleText";
import { useOpenOnce } from "@/hooks/useOpenOnce";
import { radius, space, useTheme } from "@/theme";

/** One support request for staff: the thread, a reply box and "Close request". Viewing it is audited. */
export default function AdminSupportScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Screen header={<AppBar title="Support request" parent="Admin" fallbackHref="/admin" />} gap={space[6]} keyboardInsets>
      <AdminOnly>
        <Request key={id} id={id ?? ""} />
      </AdminOnly>
    </Screen>
  );
}

function Request({ id }: { id: string }) {
  const open = useOpenOnce();
  const { data, failure, reload, apply, fail } = useAdminData(useCallback((token: string | null, signal: AbortSignal) => adminSupportApi.get(id, token, signal), [id]));
  const state = <AdminLoadState what="request" loaded={!!data} failure={failure} reload={reload} />;
  if (!data) return state;
  const pill = supportPill(data.status);
  return (
    <>
      {state}
      <View style={{ gap: space[3] }}>
        <AppText variant="2xl" accessibilityRole="header">
          {supportCategory(data.category)}
        </AppText>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space[2] }}>
          <StatusPill label={pill.label} tone={pill.tone} />
          {data.aged ? <StatusPill label={AGED_LABEL} tone="warning" icon="alert" /> : null}
          {data.priority ? <StatusPill label={PRIORITY_LABEL} tone="neutral" /> : null}
        </View>
      </View>
      <Card>
        <Detail label="From" value={supportWho(data)} />
        <Detail label="Sent" value={formatPostedAt(data.createdAt)} />
        {data.status !== "CLOSED" ? <Detail label="Waiting since" value={formatPostedAt(data.waitingSince)} /> : null}
        {data.jobId ? <Detail label="About a job" value={data.jobTrade ? `${tradeName(data.jobTrade as "PLUMBER")} job` : "A job"} /> : null}
        {data.closedAt ? <Detail label="Closed" value={`${formatPostedAt(data.closedAt)} by ${data.closedBy === "STAFF" ? "staff" : "the user"}`} /> : null}
      </Card>
      {data.jobId ? <Button label="View the job" variant="secondary" onPress={() => open({ pathname: "/admin/job/[id]", params: { id: data.jobId! } })} /> : null}
      <Notice tone="warning">The user was asked not to include passwords, ID numbers or their address, but may have. Treat everything here as personal data.</Notice>

      <Section title="Conversation">
        <View style={{ gap: space[3] }}>
          {data.messages.length === 0 ? <AppText tone="textMuted">Removed: the person deleted their account.</AppText> : null}
          {data.messages.map((m) => (
            <Bubble key={m.id} message={m} who={data.user?.username ?? "User"} />
          ))}
        </View>
      </Section>

      {data.status === "CLOSED" ? <AppText tone="textMuted">This request is closed. It can’t be answered.</AppText> : <Respond detail={data} onChange={apply} fail={fail} reload={reload} />}
    </>
  );
}

function Bubble({ message, who }: { message: SupportMessage; who: string }) {
  const { color } = useTheme();
  const staff = message.author === "STAFF";
  const from = staff ? "HandySG support" : who;
  const when = formatWhen(message.at);
  return (
    <View accessible accessibilityLabel={`${from}, ${when}: ${message.body}`} style={{ alignSelf: staff ? "flex-end" : "flex-start", alignItems: staff ? "flex-end" : "flex-start", maxWidth: "85%", gap: space[1] }}>
      <View
        style={{
          maxWidth: "100%",
          paddingVertical: space[2],
          paddingHorizontal: space[3],
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: staff ? color.primarySubtle : color.border,
          backgroundColor: staff ? color.primarySubtle : color.surface,
        }}
      >
        <AppText>{message.body}</AppText>
      </View>
      <AppText variant="xs" tone="textMuted">{`${from} · ${when}`}</AppText>
    </View>
  );
}

function Respond({ detail, onChange, fail, reload }: { detail: AdminSupportDetail; onChange: (d: AdminSupportDetail) => void; fail: (e: unknown) => void; reload: () => void }) {
  const { getAccessToken } = useSessionActions();
  const [text, setText] = useState("");
  const [tried, setTried] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const inFlight = useRef(false);
  const blank = visibleText(text).length === 0;

  async function run(action: () => Promise<AdminSupportDetail>, after?: () => void) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(undefined);
    try {
      onChange(await action());
      after?.();
    } catch (e) {
      if (isAccessRefused(e) || (e instanceof ApiError && e.httpStatus === 404)) fail(e);
      else {
        setError(
          e instanceof ApiError && e.httpStatus === 409 && e.code === "support_closed"
            ? "This request was closed in the meantime."
            : e instanceof ApiError && e.httpStatus === 400
              ? `Your reply wasn’t accepted. It may be empty or longer than the server allows. Please shorten it and try again.`
              : adminErrorMessage(e),
        );
        if (e instanceof ApiError && e.code === "support_closed") reload();
      }
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <Section title="Reply">
      <Card>
        <TextField
          label="Your reply"
          value={text}
          onChangeText={(v) => setText(v.slice(0, ADMIN_SUPPORT_TEXT_MAX))}
          multiline
          rows={4}
          maxLength={ADMIN_SUPPORT_TEXT_MAX}
          editable={!busy}
          helper={`The user is told there is a reply, not what it says. ${text.length}/${ADMIN_SUPPORT_TEXT_MAX}`}
          error={tried && blank ? "Please write a reply." : undefined}
        />
        <Button
          label="Send reply"
          loading={busy}
          onPress={() => {
            setTried(true);
            if (blank) return;
            void run(() => adminSupportApi.reply(detail.id, text.trim(), getAccessToken()), () => {
              setText("");
              setTried(false);
            });
          }}
        />
        <Button label="Close request" variant="secondary" disabled={busy} onPress={() => setConfirming(true)} />
      </Card>
      {error ? <Notice title="That didn’t work">{error}</Notice> : null}
      <DangerDialog
        visible={confirming}
        tone="warning"
        armDelayMs={CONFIRM_ARM_MS}
        title="Close this request?"
        message="The user is told it was closed and can’t add to it. They can send a new request."
        confirmLabel="Yes, close it"
        cancelLabel="Not yet"
        onConfirm={() => {
          setConfirming(false);
          void run(() => adminSupportApi.close(detail.id, getAccessToken()));
        }}
        onCancel={() => setConfirming(false)}
      />
    </Section>
  );
}
