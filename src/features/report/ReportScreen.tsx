import { useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { View } from "react-native";
import { ApiError } from "@/api/ApiError";
import { reportsApi, REPORT_DETAILS_MAX, REPORT_DETAILS_MIN, type ReportCategory } from "@/api/reports";
import { useSession, useSessionActions } from "@/auth/SessionProvider";
import { AppBar, AppText, Button, Card, Screen, TextField } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { OptionCard } from "@/features/account/OptionCard";
import { SignedInOnly } from "@/features/account/SignedInOnly";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { StepHeader } from "@/features/auth/StepHeader";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import type { JobSide } from "@/features/jobs/jobFormat";
import { visibleText } from "@/features/jobs/visibleText";
import { useGoBack } from "@/hooks/useGoBack";
import { space } from "@/theme";
import { REPORT_CATEGORIES } from "./categories";

const jobHref = (side: JobSide, id: string) => ({ pathname: side === "HANDYMAN" ? "/work/[id]" : "/job/[id]", params: { id } }) as const;

/**
 * Report a problem with a job, from either side. Not behind the Work guard: a handyman can report
 * even when suspended or lapsed. The server checks the job is theirs.
 */
export function ReportScreen({ side }: { side: JobSide }) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const session = useSession();
  return (
    <Screen header={<AppBar title="Report a problem" action="close" fallbackHref={jobHref(side, id ?? "")} />} gap={space[6]} keyboardInsets>
      <SignedInOnly reason="see your jobs">
        <ReportForm key={`${session.status === "signedIn" ? session.user.publicId : ""}:${id}`} side={side} jobId={id ?? ""} />
      </SignedInOnly>
    </Screen>
  );
}

function ReportForm({ side, jobId }: { side: JobSide; jobId: string }) {
  const { getAccessToken } = useSessionActions();
  const leave = useGoBack(jobHref(side, jobId));
  const [category, setCategory] = useState<ReportCategory>();
  const [details, setDetails] = useState("");
  const [tried, setTried] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  /** How it ended: sent now, or one of mine was already open. */
  const [ended, setEnded] = useState<"sent" | "already">();
  const inFlight = useRef(false);

  const short = visibleText(details).length < REPORT_DETAILS_MIN;
  const fieldError = tried && short ? `Please tell us a bit more (at least ${REPORT_DETAILS_MIN} characters).` : undefined;

  async function send() {
    setConfirming(false);
    if (!category || short || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(undefined);
    try {
      await reportsApi.send(side, jobId, category, details.trim(), getAccessToken());
      setEnded("sent");
    } catch (e) {
      if (e instanceof ApiError && e.code === "report_open") setEnded("already");
      else if (e instanceof ApiError && e.code === "job_state_changed") setError("This job can’t be reported, as no one has accepted it.");
      else if (e instanceof ApiError && e.httpStatus === 404) setError("This job isn’t available to you.");
      else if (e instanceof ApiError && e.code === "too_many_requests") setError("You’ve sent several reports. Please try again later.");
      else setError(authErrorMessage(e));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  if (ended) {
    return (
      <>
        <StepHeader icon="checkCircle" title={ended === "sent" ? "Report sent" : "You’ve already reported this job"}>
          {ended === "sent" ? "Thanks for telling us. HandySG staff will look at it." : "HandySG staff haven’t closed your earlier report yet. You can send another once they have."}
        </StepHeader>
        <Button label="Back to the job" onPress={leave} />
      </>
    );
  }

  return (
    <>
      <StepHeader icon="alert" title="What went wrong?">
        Only HandySG staff see your report. The other person doesn’t.
      </StepHeader>
      <View accessibilityRole="radiogroup" accessibilityLabel="What went wrong" style={{ gap: space[3] }}>
        {REPORT_CATEGORIES[side].map((c) => (
          <OptionCard key={c.value} title={c.title} hint={c.hint} selected={category === c.value} onPress={() => setCategory(c.value)} disabled={busy} />
        ))}
      </View>
      {category === "SAFETY" ? (
        <Notice tone="warning" title="In danger right now?">
          Call the police on 999 first. Reports here aren’t watched around the clock.
        </Notice>
      ) : null}
      <Card>
        <TextField
          label="What happened"
          value={details}
          onChangeText={(t) => {
            setDetails(t.slice(0, REPORT_DETAILS_MAX));
            setError(undefined);
          }}
          multiline
          maxLength={REPORT_DETAILS_MAX}
          editable={!busy}
          error={fieldError}
          helper={`${details.length}/${REPORT_DETAILS_MAX}`}
        />
      </Card>
      {category ? null : (
        <AppText variant="xs" tone="textMuted">
          Pick what went wrong to send your report.
        </AppText>
      )}
      {error ? <Notice title="Couldn’t send your report">{error}</Notice> : null}
      <Button
        label="Send report"
        onPress={() => {
          setTried(true);
          if (!short) setConfirming(true);
        }}
        disabled={!category}
        loading={busy}
      />
      <DangerDialog
        visible={confirming}
        tone="primary"
        armDelayMs={CONFIRM_ARM_MS}
        title="Send this report?"
        message="HandySG staff will read it. You can’t change it after sending."
        confirmLabel="Yes, send it"
        cancelLabel="Not yet"
        onConfirm={() => void send()}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}
