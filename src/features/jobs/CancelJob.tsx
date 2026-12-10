import { useState } from "react";
import { View } from "react-native";
import type { CancelReason } from "@/api/jobs";
import { AppText, Button, Section } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { OptionCard } from "@/features/account/OptionCard";
import { t as tg, useT } from "@/i18n";
import { space } from "@/theme";
import { CONFIRM_ARM_MS } from "./confirmArm";

export const noFeeNote = () => tg("panel.cancel.noFee");

const REASONS = ["CHANGED_PLANS", "FOUND_SOMEONE_ELSE", "HANDYMAN_LATE", "QUOTE_NOT_RIGHT", "OTHER"] as const satisfies readonly CancelReason[];
const REASON_KEY = {
  CHANGED_PLANS: ["panel.cancel.CHANGED_PLANS", "panel.cancel.CHANGED_PLANS.hint"],
  FOUND_SOMEONE_ELSE: ["panel.cancel.FOUND_SOMEONE_ELSE", "panel.cancel.FOUND_SOMEONE_ELSE.hint"],
  HANDYMAN_LATE: ["panel.cancel.HANDYMAN_LATE", "panel.cancel.HANDYMAN_LATE.hint"],
  QUOTE_NOT_RIGHT: ["panel.cancel.QUOTE_NOT_RIGHT", "panel.cancel.QUOTE_NOT_RIGHT.hint"],
  OTHER: ["panel.cancel.OTHER", "panel.cancel.OTHER.hint"],
} as const;

/**
 * "Cancel job" (amber: it can be posted again). An open job just confirms. Once someone has
 * accepted, an optional reason is offered first.
 */
export function CancelJob({ trade, trades, accepted, busy, onCancel }: { trade: string; /** The trade in the plural, as a sentence starts it: "Plumbers". */ trades?: string; accepted: boolean; busy: boolean; onCancel: (reason?: CancelReason) => void }) {
  const { t } = useT();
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
        <Section title={t("panel.cancel.title")}>
          <AppText tone="textMuted">{noFeeNote()}</AppText>
          <AppText weight={600}>{t("panel.cancel.why")}</AppText>
          <View accessibilityRole="radiogroup" accessibilityLabel={t("panel.cancel.whyLabel")} style={{ gap: space[3] }}>
            {REASONS.map((r) => (
              <OptionCard key={r} title={t(REASON_KEY[r][0])} hint={t(REASON_KEY[r][1])} selected={reason === r} onPress={() => setReason((was) => (was === r ? undefined : r))} disabled={busy} />
            ))}
          </View>
          <Button label={t("panel.cancel.btn")} variant="warning" onPress={() => setConfirming(true)} loading={busy} />
          <Button label={t("panel.cancel.keep")} variant="secondary" onPress={close} disabled={busy} />
        </Section>
      ) : (
        <Button label={t("panel.cancel.btn")} variant="warning" onPress={() => (accepted ? setOpen(true) : setConfirming(true))} loading={busy} />
      )}
      <DangerDialog
        visible={confirming}
        title={t("panel.cancel.title")}
        message={accepted ? t("panel.cancel.msgAccepted", { trade, note: noFeeNote() }) : t("panel.cancel.msgOpen", { trades: trades ?? `${trade.charAt(0).toUpperCase()}${trade.slice(1)}s` })}
        confirmLabel={accepted ? t("panel.cancel.yesCancel") : t("panel.cancel.btn")}
        cancelLabel={t("panel.cancel.keep")}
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
