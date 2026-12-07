import { useState } from "react";
import { View } from "react-native";
import { NOT_DONE_NOTE_MAX, NOT_DONE_NOTE_MIN } from "@/api/jobs";
import { AppText, Button, Card, Section, TextField } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { OptionCard } from "@/features/account/OptionCard";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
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
  const [answer, setAnswer] = useState<Answer>();
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();
  const noteError = visibleText(note).length < NOT_DONE_NOTE_MIN ? `Please say what’s left to do, in at least ${NOT_DONE_NOTE_MIN} characters.` : undefined;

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
    <Section title="Is the job done?">
      <AppText tone="textMuted">{`${who} says the work is finished.`}</AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel="Is the job done?" style={{ gap: space[3] }}>
        <OptionCard title="Yes, it’s done" hint="Close the job" selected={answer === "yes"} onPress={() => setAnswer("yes")} disabled={!canConfirm || sending} />
        <OptionCard title="Not yet" hint="Send it back and say what’s left" selected={answer === "no"} onPress={() => setAnswer("no")} disabled={!canSendBack || sending} />
      </View>
      {answer === "yes" ? <Button label="Confirm it’s done" onPress={() => setConfirming(true)} loading={sending} /> : null}
      {answer === "no" ? (
        <Card>
          <TextField
            label="What still needs doing?"
            value={note}
            onChangeText={(t) => setNote(t.slice(0, NOT_DONE_NOTE_MAX))}
            multiline
            maxLength={NOT_DONE_NOTE_MAX}
            editable={!sending}
            error={tried ? noteError : undefined}
            helper={`The ${trade} will see this. Please leave out phone numbers. ${note.length}/${NOT_DONE_NOTE_MAX}`}
          />
          <Button
            label="Send it back"
            variant="warning"
            loading={sending}
            onPress={() => {
              setTried(true);
              if (!noteError) setConfirming(true);
            }}
          />
        </Card>
      ) : null}
      {error ? <Notice title="Couldn’t send your answer">{error}</Notice> : null}
      <DangerDialog
        visible={confirming && answer === "yes"}
        tone="primary"
        armDelayMs={CONFIRM_ARM_MS}
        title="Confirm it’s done?"
        message={`The job closes, and this can’t be undone in the app. If you haven’t yet, pay the ${trade} directly.`}
        confirmLabel="Yes, close the job"
        cancelLabel="Not yet"
        onConfirm={() => void send()}
        onCancel={() => setConfirming(false)}
      />
      <DangerDialog
        visible={confirming && answer === "no"}
        tone="warning"
        armDelayMs={CONFIRM_ARM_MS}
        title="Send the job back?"
        message={`The ${trade} will see your note, and your address again until the job is done.`}
        confirmLabel="Yes, send it back"
        cancelLabel="Keep editing"
        onConfirm={() => void send()}
        onCancel={() => setConfirming(false)}
      />
    </Section>
  );
}
