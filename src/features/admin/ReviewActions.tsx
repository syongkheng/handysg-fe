import { useRef, useState } from "react";
import { View } from "react-native";
import { adminApi, adminErrorMessage, isAccessRefused, REASON_MESSAGES, reasonError, REJECT_REASON_MAX_LENGTH, type AdminApplication, type AdminApplicationDetail } from "@/api/admin";
import { ApiError, CLIENT_ERROR } from "@/api/ApiError";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppText, Button, Card, TextField } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { Notice } from "@/features/auth/Notice";
import { TRADES } from "@/features/home/trades";
import { tradeName } from "@/features/jobs/jobFormat";
import { space } from "@/theme";

type Decision = "approve" | "reject";

const TIMED_OUT = "HandySG didn’t answer in time, so your decision may not have been saved. Try again.";

/** Why the server would refuse to approve this one, in words, or undefined if it wouldn't. */
function approvalBlock(a: AdminApplicationDetail): string | undefined {
  if (a.profileStatus === "SUSPENDED") return "You can’t approve this: the handyman profile is suspended.";
  if (a.licenceType !== "NONE" && !a.hasDocument) return "You can’t approve this: there’s no licence file.";
  return undefined;
}

/**
 * Approving or rejecting a pending application, each behind a confirmation. Stays on the page once
 * decided, so what happened (including "someone else got there first") can still be said.
 */
export function ReviewActions({
  application: a,
  decided,
  reload,
  fail,
}: {
  application: AdminApplicationDetail;
  /** Shows the server's answer without loading again. */
  decided: (answer: AdminApplication) => void;
  reload: () => void;
  /** Hands the page a failure that ends the review: gone, or no longer allowed. */
  fail: (e: unknown) => void;
}) {
  const { getAccessToken } = useSessionActions();
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const [refusedReason, setRefusedReason] = useState<string>();
  const [confirming, setConfirming] = useState<Decision>();
  const [sending, setSending] = useState<Decision>();
  const [outcome, setOutcome] = useState<{ tone: "success" | "danger"; title: string; message?: string }>();
  // Set at once, unlike state: a second tap must never send a second decision.
  const inFlight = useRef(false);

  const trimmed = reason.trim();
  const reasonProblem = !trimmed ? REASON_MESSAGES.mandatory : trimmed.length > REJECT_REASON_MAX_LENGTH ? REASON_MESSAGES.length : undefined;
  const blocked = approvalBlock(a);
  const trade = tradeName(a.trade).toLowerCase();

  async function send(decision: Decision) {
    setConfirming(undefined);
    if (inFlight.current) return;
    inFlight.current = true;
    setSending(decision);
    setOutcome(undefined);
    setRefusedReason(undefined);
    try {
      const token = getAccessToken();
      const answer = decision === "approve" ? await adminApi.approve(a.id, token) : await adminApi.reject(a.id, trimmed, token);
      decided(answer);
      setOutcome({ tone: "success", title: decision === "approve" ? "Application approved" : "Application rejected" });
    } catch (e) {
      const aboutReason = reasonError(e);
      if (aboutReason) setRefusedReason(aboutReason);
      else if (isAccessRefused(e) || (e instanceof ApiError && e.httpStatus === 404)) fail(e);
      else {
        const message = e instanceof ApiError && e.code === CLIENT_ERROR.timeout ? TIMED_OUT : adminErrorMessage(e);
        setOutcome({ tone: "danger", title: decision === "approve" ? "Couldn’t approve" : "Couldn’t reject", message });
        // Someone decided it, or something about it changed: show it as it is now.
        if (e instanceof ApiError && e.httpStatus === 409) reload();
      }
    } finally {
      inFlight.current = false;
      setSending(undefined);
    }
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
      <View style={{ gap: space[2] }}>
        <Button
          label="Approve"
          accessibilityHint={blocked}
          onPress={() => setConfirming("approve")}
          disabled={!!blocked || !!sending}
          loading={sending === "approve"}
        />
        {blocked ? (
          <AppText variant="xs" tone="textMuted">
            {blocked}
          </AppText>
        ) : null}
      </View>
      <Card>
        <TextField
          label="Reason for rejection"
          value={reason}
          onChangeText={(t) => {
            setReason(t);
            setRefusedReason(undefined);
          }}
          multiline
          editable={!sending}
          helper={`The applicant will see this. ${trimmed.length}/${REJECT_REASON_MAX_LENGTH}`}
          error={refusedReason ?? (trimmed.length > REJECT_REASON_MAX_LENGTH || tried ? reasonProblem : undefined)}
        />
        <Button label="Reject application" variant="warning" onPress={askToReject} disabled={!!sending} loading={sending === "reject"} />
      </Card>
      <DangerDialog
        visible={confirming === "approve"}
        tone="primary"
        title="Approve this application?"
        message={`${a.applicant.username} will be approved as ${TRADES.find((t) => t.id === a.trade)?.withArticle}. This can’t be undone in the app.`}
        confirmLabel="Yes, approve"
        onConfirm={() => void send("approve")}
        onCancel={() => setConfirming(undefined)}
      />
      <DangerDialog
        visible={confirming === "reject"}
        tone="warning"
        title="Reject this application?"
        message={`${a.applicant.username} will see that their ${trade} application was rejected, with your reason.${a.profileStatus === "SUSPENDED" ? "" : " They can apply again."}`}
        confirmLabel="Yes, reject"
        onConfirm={() => void send("reject")}
        onCancel={() => setConfirming(undefined)}
      />
    </>
  );
}
