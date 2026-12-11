import { useState } from "react";
import { View } from "react-native";
import { HANDYMAN_NOTE_MAX, type ReleaseReason } from "@/api/handymanJobs";
import { AppText, Button, Card, Section, TextField } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { OptionCard } from "@/features/account/OptionCard";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { useT } from "@/i18n";
import { space } from "@/theme";

/** "Customer not home" has its own button, once arrived. */
const REASONS = ["CANT_MAKE_IT", "NOT_AS_DESCRIBED", "TOO_FAR", "OTHER"] as const satisfies readonly ReleaseReason[];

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
  const { t } = useT();
  const [reason, setReason] = useState<ReleaseReason>();
  const [note, setNote] = useState("");
  const [confirming, setConfirming] = useState(false);

  if (!open) return <Button label={t("workjob.give.btn")} variant="warning" onPress={() => onOpenChange(true)} disabled={busy} />;

  return (
    <Section title={t("workjob.give.title")}>
      <AppText tone="textMuted">{t("workjob.give.see")}</AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel={t("workjob.give.reason")} style={{ gap: space[3] }}>
        {REASONS.map((r) => (
          <OptionCard key={r} title={t(`workjob.give.${r}`)} hint={t(`workjob.give.${r}.hint`)} selected={reason === r} onPress={() => setReason(r)} disabled={busy} />
        ))}
      </View>
      <Card>
        <TextField
          label={t("workjob.note")}
          value={note}
          onChangeText={(t) => setNote(t.slice(0, HANDYMAN_NOTE_MAX))}
          multiline
          rows={2}
          maxLength={HANDYMAN_NOTE_MAX}
          editable={!busy}
          helper={t("workjob.give.helper", { length: String(note.length), max: String(HANDYMAN_NOTE_MAX) })}
        />
      </Card>
      <Button label={t("workjob.give.submit")} variant="warning" onPress={() => setConfirming(true)} disabled={!reason} loading={busy} />
      <Button
        label={t("workjob.give.keepBtn")}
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
        title={t("workjob.give.dlgTitle")}
        message={t("workjob.give.dlgMsg")}
        confirmLabel={t("workjob.give.dlgYes")}
        cancelLabel={t("workjob.give.dlgKeep")}
        onConfirm={() => {
          setConfirming(false);
          if (reason) onGiveUp(reason, note.trim() || undefined);
        }}
        onCancel={() => setConfirming(false)}
      />
    </Section>
  );
}
