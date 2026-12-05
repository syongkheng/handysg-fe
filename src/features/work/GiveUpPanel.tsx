import { useState } from "react";
import { View } from "react-native";
import { HANDYMAN_NOTE_MAX, type ReleaseReason } from "@/api/handymanJobs";
import { AppText, Button, Card, Section, TextField } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { OptionCard } from "@/features/account/OptionCard";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { space } from "@/theme";

/** "Customer not home" has its own button, once arrived. */
const REASONS: readonly { value: ReleaseReason; title: string; hint: string }[] = [
  { value: "CANT_MAKE_IT", title: "I can’t make it", hint: "Something came up" },
  { value: "NOT_AS_DESCRIBED", title: "The job isn’t as described", hint: "It needs something else" },
  { value: "TOO_FAR", title: "It’s too far", hint: "I can’t get there" },
  { value: "OTHER", title: "Something else", hint: "Add a note if it helps" },
];

/** Giving up an accepted job before work starts: a reason (nothing preselected), then a confirmation. */
export function GiveUpPanel({
  open,
  onOpenChange,
  busy,
  onGiveUp,
}: {
  /** Held by the page, which puts its own main action away while this is open. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  busy: boolean;
  onGiveUp: (reason: ReleaseReason, note: string | undefined) => void;
}) {
  const [reason, setReason] = useState<ReleaseReason>();
  const [note, setNote] = useState("");
  const [confirming, setConfirming] = useState(false);

  if (!open) return <Button label="Give up this job" variant="warning" onPress={() => onOpenChange(true)} disabled={busy} />;

  return (
    <Section title="Why are you giving it up?">
      <AppText tone="textMuted">The customer will see your reason and any note you add.</AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel="Reason" style={{ gap: space[3] }}>
        {REASONS.map((r) => (
          <OptionCard key={r.value} title={r.title} hint={r.hint} selected={reason === r.value} onPress={() => setReason(r.value)} disabled={busy} />
        ))}
      </View>
      <Card>
        <TextField
          label="Note (optional)"
          value={note}
          onChangeText={(t) => setNote(t.slice(0, HANDYMAN_NOTE_MAX))}
          multiline
          rows={2}
          maxLength={HANDYMAN_NOTE_MAX}
          editable={!busy}
          helper={`The customer can read this. Please leave out phone numbers and addresses. ${note.length}/${HANDYMAN_NOTE_MAX}`}
        />
      </Card>
      <Button label="Give up job" variant="warning" onPress={() => setConfirming(true)} disabled={!reason} loading={busy} />
      <Button
        label="Keep this job"
        variant="secondary"
        onPress={() => {
          onOpenChange(false);
          setReason(undefined);
        }}
        disabled={busy}
      />
      <DangerDialog
        visible={confirming}
        tone="warning"
        armDelayMs={CONFIRM_ARM_MS}
        title="Give up this job?"
        message="It goes back to open jobs for other handymen, and you won’t see it again. The customer sees your reason and note."
        confirmLabel="Yes, give it up"
        cancelLabel="Keep job"
        onConfirm={() => {
          setConfirming(false);
          if (reason) onGiveUp(reason, note.trim() || undefined);
        }}
        onCancel={() => setConfirming(false)}
      />
    </Section>
  );
}
