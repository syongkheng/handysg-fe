import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { ApiError } from "@/api/ApiError";
import { handymanJobsApi, type HandymanJob } from "@/api/handymanJobs";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppBar, AppText, BottomBar, Button, Screen } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { StaleNote } from "@/features/jobs/StaleNote";
import { useLiveData } from "@/features/jobs/useLiveData";
import { AssignedJob } from "@/features/work/AssignedJob";
import { PreviewJob } from "@/features/work/PreviewJob";
import { WorkGate } from "@/features/work/WorkGate";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { space } from "@/theme";

const frame = (content: ReactNode, footer?: ReactNode) => (
  <Screen
    header={<AppBar title="Job" parent="Work" fallbackHref="/work" />}
    gap={space[6]}
    edges={footer ? ["left", "right"] : undefined}
    footer={footer}
    footerFlush
    keyboardInsets
  >
    {content}
  </Screen>
);

/** One job as a handyman sees it: an open one to accept or hide, or one they hold. */
export default function WorkJobScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <WorkGate frame={frame}>
      <WorkJob key={id} id={id ?? ""} />
    </WorkGate>
  );
}

type Busy = "accept" | "pass";

function WorkJob({ id }: { id: string }) {
  const router = useRouter();
  const { getAccessToken } = useSessionActions();
  const { state, refresh, reload, apply } = useLiveData(useCallback((signal: AbortSignal) => handymanJobsApi.get(id, getAccessToken(), signal), [id, getAccessToken]));
  const [confirming, setConfirming] = useState<Busy>();
  const [busy, setBusy] = useState<Busy>();
  const [error, setError] = useState<{ title: string; message: string }>();
  /** Someone else got it, or it closed, as we tried: nothing left to do here. */
  const [lost, setLost] = useState<string>();
  // Set at once, unlike state: a second tap must never send a second request.
  const inFlight = useRef(false);

  const leave = () => (router.canGoBack() ? router.back() : router.replace("/work"));

  async function run(action: Busy, send: () => Promise<void>) {
    setConfirming(undefined);
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(action);
    setError(undefined);
    try {
      await send();
    } catch (e) {
      if (e instanceof ApiError && (e.code === "job_taken" || e.code === "job_unavailable")) setLost(e.message);
      else {
        setError({ title: action === "accept" ? "Couldn’t accept the job" : "Couldn’t hide the job", message: authErrorMessage(e) });
        if (e instanceof ApiError && (e.httpStatus === 409 || e.httpStatus === 404)) void refresh();
      }
    } finally {
      inFlight.current = false;
      setBusy(undefined);
    }
  }

  const accept = () => run("accept", async () => apply(await handymanJobsApi.accept(id, getAccessToken())));
  const pass = () =>
    run("pass", async () => {
      await handymanJobsApi.pass(id, getAccessToken());
      leave();
    });

  if (lost) {
    return frame(
      <>
        <Notice tone="info" title="This job is no longer open">
          {lost}
        </Notice>
        <Button label="Back to open jobs" onPress={leave} />
      </>,
    );
  }
  if (state.status === "loading") return frame(<AppText tone="textMuted">Loading the job…</AppText>);
  if (state.status === "error") {
    const gone = state.error instanceof ApiError && (state.error.httpStatus === 404 || state.error.httpStatus === 400);
    return frame(
      gone ? (
        <>
          <Notice tone="info" title="Job not available">
            This job is no longer available to you.
          </Notice>
          <Button label="Back to Work" onPress={leave} />
        </>
      ) : (
        <>
          <Notice title="Couldn’t load the job">{authErrorMessage(state.error)}</Notice>
          <Button label="Try again" variant="secondary" onPress={reload} />
        </>
      ),
    );
  }

  const job: HandymanJob = state.data;
  const notices = (
    <>
      {state.stale ? <StaleNote onRetry={refresh} /> : null}
      {error ? <Notice title={error.title}>{error.message}</Notice> : null}
    </>
  );

  if (job.status !== "OPEN") {
    return frame(
      <>
        {notices}
        <AssignedJob job={job} />
      </>,
    );
  }

  return frame(
    <>
      <PreviewJob job={job} />
      {notices}
      {job.actions.includes("PASS") ? <Button label="Not for me" variant="secondary" onPress={() => setConfirming("pass")} disabled={!!busy} loading={busy === "pass"} /> : null}
      <DangerDialog
        visible={confirming === "accept"}
        tone="primary"
        armDelayMs={CONFIRM_ARM_MS}
        title="Accept this job?"
        message={`The customer will see your name${job.trade === "LOCKSMITH" ? "" : " and licence number"}. The job is locked to you.`}
        confirmLabel="Yes, accept"
        cancelLabel="Not yet"
        onConfirm={() => void accept()}
        onCancel={() => setConfirming(undefined)}
      />
      <DangerDialog
        visible={confirming === "pass"}
        tone="warning"
        armDelayMs={CONFIRM_ARM_MS}
        title="Hide this job?"
        message="You won’t see it in your open jobs again. Other handymen still can."
        confirmLabel="Hide job"
        cancelLabel="Keep it"
        onConfirm={() => void pass()}
        onCancel={() => setConfirming(undefined)}
      />
    </>,
    job.actions.includes("ACCEPT") ? (
      <BottomBar>
        <Button label="Accept job" onPress={() => setConfirming("accept")} disabled={!!busy} loading={busy === "accept"} />
      </BottomBar>
    ) : undefined,
  );
}
