import { useRef, useState } from "react";
import { View } from "react-native";
import { supportApi, type SupportMessage, type SupportThread } from "@/api/support";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppText, Button, Card, StatusPill, TextField, type PillTone } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { Notice } from "@/features/auth/Notice";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { formatWhen } from "@/features/jobs/jobFormat";
import { visibleText } from "@/features/jobs/visibleText";
import { useT } from "@/i18n";
import { radius, space, useTheme } from "@/theme";
import { SupportNotes } from "./SupportNotes";
import { categoryLabel, isClosed, isClosedError, statusLabel, supportErrorMessage } from "./supportText";
import { DEFAULT_MAX_TEXT } from "@/api/support";
import { useSupportOptions } from "./useSupportOptions";

const TONES: Record<string, PillTone> = { OPEN: "info", REPLIED: "success", CLOSED: "neutral" };

/**
 * One request: its status, the bubbles (mine on the right, HandySG support on the left), a follow-up box that opens a replied
 * request again, and "Close this request" with a confirm. A closed request is read only. Staff are never named.
 */
export function ThreadView({ thread, onChange, onStale }: { thread: SupportThread; onChange: (t: SupportThread) => void; onStale: () => void }) {
  const { t } = useT();
  const { getAccessToken } = useSessionActions();
  const options = useSupportOptions();
  const { request, messages } = thread;
  const closed = isClosed(request);
  const max = options && options.maxTextLength > 0 ? options.maxTextLength : DEFAULT_MAX_TEXT;
  const [text, setText] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const inFlight = useRef(false);

  async function run(action: () => Promise<SupportThread>, after?: () => void) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(undefined);
    try {
      onChange(await action());
      after?.();
    } catch (e) {
      setError(supportErrorMessage(e));
      if (isClosedError(e)) onStale();
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  const send = () => {
    setTried(true);
    if (visibleText(text).length === 0) return;
    void run(() => supportApi.send(request.id, text.trim(), getAccessToken()), () => {
      setText("");
      setTried(false);
    });
  };

  return (
    <>
      <View style={{ gap: space[2] }}>
        <AppText variant="2xl" accessibilityRole="header">
          {categoryLabel(request.category)}
        </AppText>
        <StatusPill label={statusLabel(request.status)} tone={TONES[request.status] ?? "info"} />
      </View>

      <View style={{ gap: space[3] }}>
        {messages.map((m) => (
          <Bubble key={m.id} message={m} />
        ))}
      </View>

      {closed ? (
        <Card>
          <AppText weight={600}>{request.closedBy === "STAFF" ? t("support.closedByStaff") : t("support.closedByYou")}</AppText>
          <AppText tone="textMuted">{t("support.closedRead")}</AppText>
        </Card>
      ) : (
        <>
          {request.status === "REPLIED" ? (
            <AppText variant="sm" tone="textMuted">
              {t("support.followUpRepliedHint")}
            </AppText>
          ) : null}
          <View style={{ gap: space[1] }}>
            <TextField
              label={t("support.followUp")}
              value={text}
              onChangeText={(v) => setText(v.slice(0, max))}
              multiline
              rows={3}
              maxLength={max}
              editable={!busy}
              error={tried && visibleText(text).length === 0 ? t("support.new.err.text") : undefined}
            />
            <AppText variant="xs" tone="textMuted" style={{ textAlign: "right" }}>
              {t("support.new.counter", { count: String(text.length), max: String(max) })}
            </AppText>
          </View>
          {options ? <SupportNotes options={options} /> : null}
          <Button label={t("support.send")} accessibilityLabel={t("support.sendA11y")} loading={busy} onPress={send} />
          <Button label={t("support.close")} variant="secondary" disabled={busy} onPress={() => setConfirming(true)} />
        </>
      )}
      {error ? <Notice title={t("support.err.title")}>{error}</Notice> : null}
      <DangerDialog
        visible={confirming}
        tone="warning"
        armDelayMs={CONFIRM_ARM_MS}
        title={t("support.close.title")}
        message={t("support.close.message")}
        confirmLabel={t("support.close.confirm")}
        cancelLabel={t("support.close.keep")}
        onConfirm={() => {
          setConfirming(false);
          void run(() => supportApi.close(request.id, getAccessToken()));
        }}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}

/** One message: mine on the right, HandySG support on the left. Staff are never named. */
function Bubble({ message }: { message: SupportMessage }) {
  const { color } = useTheme();
  const { t } = useT();
  const from = message.mine ? t("support.from.you") : t("support.from.staff");
  const when = formatWhen(message.at);
  return (
    <View
      accessible
      accessibilityLabel={t("support.bubble", { from, when, body: message.body })}
      style={{ alignSelf: message.mine ? "flex-end" : "flex-start", alignItems: message.mine ? "flex-end" : "flex-start", maxWidth: "85%", gap: space[1] }}
    >
      <View
        style={{
          maxWidth: "100%",
          paddingVertical: space[2],
          paddingHorizontal: space[3],
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: message.mine ? color.primarySubtle : color.border,
          backgroundColor: message.mine ? color.primarySubtle : color.surface,
        }}
      >
        <AppText>{message.body}</AppText>
      </View>
      <AppText variant="xs" tone="textMuted">
        {t("support.bubbleMeta", { from, when })}
      </AppText>
    </View>
  );
}
