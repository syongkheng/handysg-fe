import { useState } from "react";
import { View } from "react-native";
import type { CancelReason } from "@/api/jobs";
import { AppText, Button, Section } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { OptionCard } from "@/features/account/OptionCard";
import { space } from "@/theme";
import { CONFIRM_ARM_MS } from "./confirmArm";

export const NO_FEE_NOTE = "HandySG doesn’t charge a fee in the app. Cancellation rules may be added later.";

const REASONS: readonly { value: CancelReason; title: string; hint: string }[] = [
  { value: "CHANGED_PLANS", title: "My plans changed", hint: "I don’t need it now" },
  { value: "FOUND_SOMEONE_ELSE", title: "I found someone else", hint: "Another handyman is doing it" },
  { value: "HANDYMAN_LATE", title: "The handyman is late", hint: "I can’t keep waiting" },
  { value: "QUOTE_NOT_RIGHT", title: "The quote isn’t right", hint: "It isn’t what I expected" },
  { value: "OTHER", title: "Something else", hint: "Another reason" },
];

/**
 * "Cancel job" (amber: it can be posted again). An open job just confirms. Once someone has
 * accepted, an optional reason is offered first.
 */
export function CancelJob({ trade, accepted, busy, onCancel }: { trade: string; accepted: boolean; busy: boolean; onCancel: (reason?: CancelReason) => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<CancelReason>();
  const [confirming, setConfirming] = useState(false);
  const close = () => {
    setOpen(false);
    setReason(undefined);
  };

  return (
    <>
      {open ? (
        <Section title="Cancel this job?">
          <AppText tone="textMuted">{NO_FEE_NOTE}</AppText>
          <AppText weight={600}>Why? (optional)</AppText>
          <View accessibilityRole="radiogroup" accessibilityLabel="Why are you cancelling?" style={{ gap: space[3] }}>
            {REASONS.map((r) => (
              <OptionCard key={r.value} title={r.title} hint={r.hint} selected={reason === r.value} onPress={() => setReason((was) => (was === r.value ? undefined : r.value))} disabled={busy} />
            ))}
          </View>
          <Button label="Cancel job" variant="warning" onPress={() => setConfirming(true)} loading={busy} />
          <Button label="Keep job" variant="secondary" onPress={close} disabled={busy} />
        </Section>
      ) : (
        <Button label="Cancel job" variant="warning" onPress={() => (accepted ? setOpen(true) : setConfirming(true))} loading={busy} />
      )}
      <DangerDialog
        visible={confirming}
        title="Cancel this job?"
        message={
          accepted
            ? `Your ${trade} will see that you cancelled. ${NO_FEE_NOTE}`
            : `${trade.charAt(0).toUpperCase()}${trade.slice(1)}s will no longer see it. You can post a new job any time.`
        }
        confirmLabel={accepted ? "Yes, cancel job" : "Cancel job"}
        cancelLabel="Keep job"
        tone="warning"
        armDelayMs={CONFIRM_ARM_MS}
        onConfirm={() => {
          setConfirming(false);
          onCancel(reason);
        }}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}
