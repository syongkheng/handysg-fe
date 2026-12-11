import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Keyboard, View } from "react-native";
import { adminApi, adminErrorMessage, isAccessRefused, NO_NAME_REASON, REASON_MESSAGES, reasonError, REJECT_REASON_MAX_LENGTH, type AdminApplication, type AdminApplicationDetail } from "@/api/admin";
import { ApiError, CLIENT_ERROR } from "@/api/ApiError";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppText, Button, Card, Checkbox, Section, TextField } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { OptionCard } from "@/features/account/OptionCard";
import { EMPTY_DATE, formatDateOfBirth, type DateParts } from "@/features/age/dateOfBirth";
import { inEnglish } from "@/i18n";
import { DateOfBirthField } from "@/features/age/DateOfBirthField";
import { Notice } from "@/features/auth/Notice";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { EXPIRY_REFUSED, readExpiryDate } from "@/features/handyman/licenceExpiry";
import { TRADES } from "@/features/home/trades.en";
import { tradeName } from "@/features/jobs/jobFormat.en";
import { space } from "@/theme";

const longDate = (iso: string) => inEnglish(() => formatDateOfBirth(iso));

type Decision = "approve" | "reject";

export { CONFIRM_ARM_MS };

const TIMED_OUT = "HandySG didn’t answer in time, so your decision may not have been saved. Try again.";

/** Why the server would refuse to approve this one, in words, or undefined if it wouldn't. */
function approvalBlock(a: AdminApplicationDetail): string | undefined {
  if (a.profileStatus === "SUSPENDED") return "You can’t approve this: the handyman profile is suspended.";
  if (a.licenceType !== "NONE" && !a.hasDocument) return "You can’t approve this: there’s no licence file.";
  if (!a.realName) return "You can’t approve this: there’s no full name. Reject it so they can apply again.";
  return undefined;
}

/**
 * Approving or rejecting a pending application: the admin chooses one (nothing is chosen for them),
 * only its panel is shown, and either is confirmed before it's sent. A plumber or electrician is
 * only approved once the admin enters the licence's expiry date and ticks that the full name matches it. The choice is dropped when the
 * page is left; a typed reason lasts as long as the page does. Stays on the page once decided, so
 * what happened (including "someone else got there first") can still be said.
 */
export function ReviewActions({
  application: a,
  decided,
  reload,
  fail,
  revealEnd,
}: {
  application: AdminApplicationDetail;
  /** Shows the server's answer without loading again. */
  decided: (answer: AdminApplication) => void;
  reload: () => void;
  /** Hands the page a failure that ends the review: gone, or no longer allowed. */
  fail: (e: unknown) => void;
  /** Scrolls to the end of the page, where the chosen decision's panel is. */
  revealEnd: () => void;
}) {
  const { getAccessToken } = useSessionActions();
  const [choice, setChoice] = useState<Decision>();
  // An application with no full name can only be rejected, so the reason to send is filled in.
  const [reason, setReason] = useState(a.realName ? "" : NO_NAME_REASON);
  // Never carried over: ticked afresh each time Approve is chosen.
  const [nameMatches, setNameMatches] = useState(false);
  // The licence's last valid day, as typed. Kept like the reason when switching between the two.
  const [expiry, setExpiry] = useState<DateParts>(EMPTY_DATE);
  const [triedExpiry, setTriedExpiry] = useState(false);
  const [refusedExpiry, setRefusedExpiry] = useState<string>();
  const [tried, setTried] = useState(false);
  const [refusedReason, setRefusedReason] = useState<string>();
  const [confirming, setConfirming] = useState<Decision>();
  const [sending, setSending] = useState<Decision>();
  const [outcome, setOutcome] = useState<{ tone: "success" | "danger"; title: string; message?: string }>();
  // Set at once, unlike state: a second tap must never send a second decision.
  const inFlight = useRef(false);
  // Only the admin's own choice scrolls the page, once its panel has been laid out.
  const revealPending = useRef(false);
  const typing = useRef(false);

  const clearChoice = useCallback(() => {
    setChoice(undefined);
    setNameMatches(false);
    setConfirming(undefined);
    setTried(false);
    setTriedExpiry(false);
    revealPending.current = false;
    typing.current = false;
  }, []);
  // The page can stay mounted behind another one: coming back to it starts the decision afresh.
  useFocusEffect(useCallback(() => clearChoice, [clearChoice]));

  // Once the keyboard is up there's less room: keep the reason and its button above it.
  useEffect(() => {
    const shown = Keyboard.addListener("keyboardDidShow", () => {
      if (typing.current) requestAnimationFrame(revealEnd);
    });
    return () => shown.remove();
  }, [revealEnd]);

  const trimmed = reason.trim();
  const reasonProblem = !trimmed ? REASON_MESSAGES.mandatory : trimmed.length > REJECT_REASON_MAX_LENGTH ? REASON_MESSAGES.length : undefined;
  const blocked = approvalBlock(a);
  const needsTick = a.licenceType !== "NONE";
  const read = readExpiryDate(expiry);
  const trade = tradeName(a.trade).toLowerCase();
  const asTrade = TRADES.find((t) => t.id === a.trade)?.withArticle;

  // A reload can make approving impossible: never leave it chosen, or its dialog open.
  if (blocked && (choice === "approve" || confirming === "approve")) {
    setChoice(undefined);
    setConfirming(undefined);
  }

  function choose(next: Decision) {
    if (next === choice) return;
    setChoice(next);
    setNameMatches(false);
    setTried(false);
    setTriedExpiry(false);
    setOutcome(undefined);
    revealPending.current = true;
    typing.current = false;
  }

  /** The panel is new, or has grown (a long reason): bring its end into view if that's wanted. */
  function panelLaidOut() {
    if (!revealPending.current && !typing.current) return;
    revealPending.current = false;
    requestAnimationFrame(revealEnd);
  }

  async function send(decision: Decision) {
    setConfirming(undefined);
    if (inFlight.current) return;
    inFlight.current = true;
    setSending(decision);
    setOutcome(undefined);
    setRefusedReason(undefined);
    setRefusedExpiry(undefined);
    try {
      const token = getAccessToken();
      const answer = decision === "approve" ? await adminApi.approve(a.id, token, needsTick && nameMatches, needsTick ? read.iso : undefined) : await adminApi.reject(a.id, trimmed, token);
      decided(answer);
      setOutcome({ tone: "success", title: decision === "approve" ? "Application approved" : "Application rejected" });
    } catch (e) {
      const aboutReason = reasonError(e);
      if (aboutReason) setRefusedReason(aboutReason);
      else if (e instanceof ApiError && e.fieldName === "expiresOn") setRefusedExpiry(EXPIRY_REFUSED);
      else if (isAccessRefused(e) || (e instanceof ApiError && e.httpStatus === 404)) fail(e);
      else {
        const message = e instanceof ApiError && e.code === CLIENT_ERROR.timeout ? TIMED_OUT : adminErrorMessage(e);
        setOutcome({ tone: "danger", title: decision === "approve" ? "Couldn’t approve" : "Couldn’t reject", message });
        // Someone decided it, or something about it changed: show it as it is now.
        if (e instanceof ApiError && e.httpStatus === 409) {
          clearChoice();
          reload();
        }
      }
    } finally {
      inFlight.current = false;
      setSending(undefined);
    }
  }

  function askToApprove() {
    setTriedExpiry(true);
    if (!needsTick || !read.error) setConfirming("approve");
  }

  function askToReject() {
    setTried(true);
    if (!reasonProblem) setConfirming("reject");
  }

  const notice = outcome ? (
    <Notice tone={outcome.tone} title={outcome.title}>
      {outcome.message}
    </Notice>
  ) : null;
  if (a.status !== "PENDING") return notice;

  return (
    <>
      {notice}
      <Section title="Decision">
        <View accessibilityRole="radiogroup" accessibilityLabel="Decision" style={{ gap: space[3] }}>
          <OptionCard
            title="Approve"
            hint={blocked ?? `Their profile will show they’re approved as ${asTrade}`}
            selected={choice === "approve"}
            onPress={() => choose("approve")}
            disabled={!!blocked || !!sending}
          />
          <OptionCard title="Reject" hint="Give a reason the applicant will see" selected={choice === "reject"} onPress={() => choose("reject")} disabled={!!sending} />
        </View>
        {choice === "approve" ? (
          <View key="approve" testID="decision-panel" onLayout={panelLaidOut} style={{ gap: space[2] }}>
            {needsTick ? (
              <>
                <DateOfBirthField
                  label="Licence expiry date"
                  value={expiry}
                  onChange={(v) => {
                    setExpiry(v);
                    setRefusedExpiry(undefined);
                  }}
                  editable={!sending}
                  onFocus={() => (typing.current = true)}
                  onBlur={() => (typing.current = false)}
                  error={refusedExpiry ?? (triedExpiry || expiry.year.length === 4 ? read.error : undefined)}
                />
                <AppText variant="xs" tone="textMuted">
                  The last day the licence is valid. After it, they can’t take new jobs until approved again.
                </AppText>
                <Checkbox label="The full name matches the licence" checked={nameMatches} onChange={setNameMatches} disabled={!!sending} />
              </>
            ) : null}
            <Button label="Approve application" onPress={askToApprove} disabled={!!sending || (needsTick && !nameMatches)} loading={sending === "approve"} />
          </View>
        ) : choice === "reject" ? (
          <View key="reject" testID="decision-panel" onLayout={panelLaidOut}>
            <Card>
              <TextField
                label="Reason for rejection"
                value={reason}
                onChangeText={(t) => {
                  setReason(t);
                  setRefusedReason(undefined);
                }}
                onFocus={() => (typing.current = true)}
                onBlur={() => (typing.current = false)}
                multiline
                editable={!sending}
                helper={`The applicant will see this. ${trimmed.length}/${REJECT_REASON_MAX_LENGTH}`}
                error={refusedReason ?? (trimmed.length > REJECT_REASON_MAX_LENGTH || tried ? reasonProblem : undefined)}
              />
              <Button label="Reject application" variant="warning" onPress={askToReject} disabled={!!sending} loading={sending === "reject"} />
            </Card>
          </View>
        ) : null}
      </Section>
      <DangerDialog
        visible={confirming === "approve" && (!needsTick || !!read.iso)}
        tone="primary"
        armDelayMs={CONFIRM_ARM_MS}
        title="Approve this application?"
        message={`${a.applicant.username} will be approved as ${asTrade}${needsTick && read.iso ? `, with a licence valid until ${longDate(read.iso)}` : ""}. This can’t be undone in the app.`}
        confirmLabel="Yes, approve"
        cancelLabel={needsTick ? "Go back and check" : "Cancel"}
        onConfirm={() => void send("approve")}
        onCancel={() => setConfirming(undefined)}
      />
      <DangerDialog
        visible={confirming === "reject"}
        tone="warning"
        armDelayMs={CONFIRM_ARM_MS}
        title="Reject this application?"
        message={`${a.applicant.username} will see that their ${trade} application was rejected, with your reason.${a.profileStatus === "SUSPENDED" ? "" : " They can apply again."}`}
        confirmLabel="Yes, reject"
        onConfirm={() => void send("reject")}
        onCancel={() => setConfirming(undefined)}
      />
    </>
  );
}
