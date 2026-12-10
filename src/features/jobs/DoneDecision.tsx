import { useState } from "react";
import { View } from "react-native";
import { NOT_DONE_NOTE_MAX, NOT_DONE_NOTE_MIN } from "@/api/jobs";
import { AppText, Button, Card, Section, TextField } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { OptionCard } from "@/features/account/OptionCard";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { useT } from "@/i18n";
import { space } from "@/theme";
import { CONFIRM_ARM_MS } from "./confirmArm";
import { visibleText } from "./visibleText";

type Answer = "yes" | "no";

/**
 * The handyman says the work is finished: the customer picks yes or not yet (nothing preselected),
 * submits, then confirms.
 */
export function DoneDecision({
  who,
  trade,
  canConfirm,
  canSendBack,
  onConfirm,
  onSendBack,
}: {
  who: string;
  /** Lower case: "plumber". */
  trade: string;
  canConfirm: boolean;
  canSendBack: boolean;
  onConfirm: () => Promise<void>;
  onSendBack: (note: string) => Promise<void>;
}) {
  const { t } = useT();
  const [answer, setAnswer] = useState<Answer>();
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();
  const noteError = visibleText(note).length < NOT_DONE_NOTE_MIN ? t("panel.done.noteError", { min: String(NOT_DONE_NOTE_MIN) }) : undefined;

  async function send() {
    setConfirming(false);
    if (!answer || sending) return;
    setSending(true);
    setError(undefined);
    try {
      await (answer === "yes" ? onConfirm() : onSendBack(note.trim()));
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setSending(false);
    }
  }

  return (
    <Section title={t("panel.done.title")}>
      <AppText tone="textMuted">{t("panel.done.says", { who })}</AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel={t("panel.done.title")} style={{ gap: space[3] }}>
        <OptionCard title={t("panel.done.yes")} hint={t("panel.done.yesHint")} selected={answer === "yes"} onPress={() => setAnswer("yes")} disabled={!canConfirm || sending} />
        <OptionCard title={t("panel.done.no")} hint={t("panel.done.noHint")} selected={answer === "no"} onPress={() => setAnswer("no")} disabled={!canSendBack || sending} />
      </View>
      {answer === "yes" ? <Button label={t("panel.done.confirmBtn")} onPress={() => setConfirming(true)} loading={sending} /> : null}
      {answer === "no" ? (
        <Card>
          <TextField
            label={t("panel.done.what")}
            value={note}
            onChangeText={(v) => setNote(v.slice(0, NOT_DONE_NOTE_MAX))}
            multiline
            maxLength={NOT_DONE_NOTE_MAX}
            editable={!sending}
            error={tried ? noteError : undefined}
            helper={t("panel.done.helper", { trade, length: String(note.length), max: String(NOT_DONE_NOTE_MAX) })}
          />
          <Button
            label={t("panel.done.sendBack")}
            variant="warning"
            loading={sending}
            onPress={() => {
              setTried(true);
              if (!noteError) setConfirming(true);
            }}
          />
        </Card>
      ) : null}
      {error ? <Notice title={t("panel.done.cantSend")}>{error}</Notice> : null}
      <DangerDialog
        visible={confirming && answer === "yes"}
        tone="primary"
        armDelayMs={CONFIRM_ARM_MS}
        title={t("panel.done.confirmTitle")}
        message={t("panel.done.confirmMsg", { trade })}
        confirmLabel={t("panel.done.yesClose")}
        cancelLabel={t("panel.done.no")}
        onConfirm={() => void send()}
        onCancel={() => setConfirming(false)}
      />
      <DangerDialog
        visible={confirming && answer === "no"}
        tone="warning"
        armDelayMs={CONFIRM_ARM_MS}
        title={t("panel.done.backTitle")}
        message={t("panel.done.backMsg", { trade })}
        confirmLabel={t("panel.done.yesBack")}
        cancelLabel={t("panel.done.keepEditing")}
        onConfirm={() => void send()}
        onCancel={() => setConfirming(false)}
      />
    </Section>
  );
}
