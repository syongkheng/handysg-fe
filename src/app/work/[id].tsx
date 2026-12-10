import { useLocalSearchParams } from "expo-router";
import { type ReactNode, type Ref, useCallback, useEffect, useRef, useState } from "react";
import { View, type ScrollViewInstance } from "react-native";
import { ApiError } from "@/api/ApiError";
import { handymanJobsApi, type EtaMinutes, ETA_MINUTES, type HandymanJob, OFFER_ETA_MINUTES, type OfferEtaMinutes, offersOn, type ReleaseReason } from "@/api/handymanJobs";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppBar, AppText, BottomBar, Button, FilterChips, Screen } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { authErrorMessage } from "@/features/auth/authErrors";
import { ReportEntry } from "@/features/report/ReportEntry";
import { Notice } from "@/features/auth/Notice";
import { ProposeTime } from "@/features/jobs/ProposeTime";
import { RatingSection } from "@/features/jobs/RatingSection";
import { StaleNote } from "@/features/jobs/StaleNote";
import { TimeProposal } from "@/features/jobs/TimeProposal";
import { JOB_POLL_MS, useLiveData } from "@/features/jobs/useLiveData";
import { AssignedJob } from "@/features/work/AssignedJob";
import { HeldJobs } from "@/features/work/HeldJobs";
import { GiveUpPanel } from "@/features/work/GiveUpPanel";
import { PreviewJob } from "@/features/work/PreviewJob";
import { QuoteForm } from "@/features/work/QuoteForm";
import { confirmCopy, nextStep, STEP_LABEL, type ConfirmedAction } from "@/features/work/stepActions";
import { useRecheckAccess } from "@/features/work/useRecheckAccess";
import { refreshAvailableCount } from "@/features/work/useAvailableCount";
import { ENOUGH_OFFERS_TEXT, etaText, offerErrorMessage, WITHDRAW_MESSAGE, WITHDRAW_TITLE } from "@/features/work/offerText";
import { WorkGate } from "@/features/work/WorkGate";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { isFinished } from "@/features/jobs/jobFormat";
import { useOpenedFrom } from "@/features/notify/useOpenedFrom";
import { isSharingSupported } from "@/features/tracking/nativeLocation";
import { TravelSharingNotice } from "@/features/tracking/TravelSharingNotice";
import { t } from "@/i18n";
import { useTravelSharing } from "@/features/tracking/useTravelSharing";
import { useGoBack } from "@/hooks/useGoBack";
import { space } from "@/theme";

function JobFrame({ children, footer, scrollRef }: { children: ReactNode; footer?: ReactNode; scrollRef?: Ref<ScrollViewInstance> }) {
  const from = useOpenedFrom("Work", "/work");
  return (
    <Screen
      scrollRef={scrollRef}
      header={<AppBar title="Job" {...from} />}
      gap={space[6]}
      edges={footer ? ["left", "right"] : undefined}
      footer={footer}
      footerFlush
      keyboardInsets
    >
      {children}
    </Screen>
  );
}

const frame = (content: ReactNode, footer?: ReactNode) => <JobFrame footer={footer}>{content}</JobFrame>;

/** One job as a handyman sees it: an open one to accept or hide, or one they hold. */
export default function WorkJobScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    // Suspended, they still see where it stands, any reason staff gave, and can report it.
    <WorkGate frame={frame} whenSuspended={<HeldJobs key={id} only={id ?? ""} />}>
      <WorkJob key={id} id={id ?? ""} />
    </WorkGate>
  );
}

type Busy = "accept" | "pass" | "release" | "offer" | "withdraw" | ConfirmedAction;
/** Questions about the open job or giving up: not a step the job's own actions allow. */
const isLocalAsk = (c: Busy) => c === "accept" || c === "pass" || c === "release" || c === "offer" || c === "withdraw";

const FAILED: Record<Busy, string> = {
  accept: "Couldn’t accept the job",
  pass: "Couldn’t hide the job",
  release: "Couldn’t give up the job",
  offer: "Couldn’t send your offer",
  withdraw: "Couldn’t withdraw your offer",
  ON_THE_WAY: "Couldn’t tell the customer",
  ARRIVED: "Couldn’t tell the customer",
  START: "Couldn’t start the work",
  DONE: "Couldn’t mark it done",
  CUSTOMER_NOT_HOME: "Couldn’t close the job",
};

const ETA_OPTIONS = ETA_MINUTES.map((m) => ({ value: m, label: `${m} min` }));
const CLOSED_OFFER_NOTE: Record<string, string> = {
  WITHDRAWN: "You withdrew your offer. You can’t offer on this job again.",
  DECLINED: "The customer declined your offer.",
  NOT_CHOSEN: "The customer chose another handyman.",
  CHOSEN: "You were chosen for this job.",
};
const OFFER_ETA_OPTIONS = OFFER_ETA_MINUTES.map((m) => ({ value: m, label: etaText(m) }));

function WorkJob({ id }: { id: string }) {
  const { getAccessToken } = useSessionActions();
  /** Someone else got it as we tried, or we gave it up: nothing left to do here. */
  const [left, setLeft] = useState<{ title: string; message: string; back: string; /** I held it, so I can still report it. */ held?: boolean }>();
  const { state, refresh, reload, apply } = useLiveData(
    useCallback((signal: AbortSignal) => handymanJobsApi.get(id, getAccessToken(), signal), [id, getAccessToken]),
    (job) => (left || isFinished(job.status) ? undefined : JOB_POLL_MS),
    { signals: id },
  );
  useRecheckAccess(state.status === "error" ? state.error : undefined);
  const travel = useTravelSharing(id, state.status === "done" ? state.data : undefined);
  const [confirming, setConfirming] = useState<Busy>();
  const [busy, setBusy] = useState<Busy>();
  const [error, setError] = useState<{ title: string; message: string }>();
  const [eta, setEta] = useState<EtaMinutes>();
  const [offerEta, setOfferEta] = useState<OfferEtaMinutes>();
  const [quoting, setQuoting] = useState(false);
  const [givingUp, setGivingUp] = useState(false);
  const [proposing, setProposing] = useState(false);
  /** The quote form was open when the job stopped taking quotes. */
  const [formClosed, setFormClosed] = useState(false);
  const scroll = useRef<ScrollViewInstance>(null);
  // The quote form opens at the top. Scrolled once it's on the page: before that, a browser keeps
  // the old view in place as the form is added above it.
  useEffect(() => {
    if (quoting) scroll.current?.scrollTo({ y: 0, animated: true });
  }, [quoting]);
  // Set at once, unlike state: a second tap must never send a second request.
  const inFlight = useRef(false);

  const leave = useGoBack("/work");

  async function run(action: Busy, send: () => Promise<void>) {
    setConfirming(undefined);
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(action);
    setError(undefined);
    try {
      await send();
    } catch (e) {
      if (e instanceof ApiError && (e.code === "job_taken" || e.code === "job_unavailable")) {
        setLeft({ title: "This job is no longer open", message: e.message, back: "Back to open jobs" });
        refreshAvailableCount();
      } else {
        setError({ title: FAILED[action], message: action === "offer" || action === "withdraw" ? offerErrorMessage(e) : authErrorMessage(e) });
        if (e instanceof ApiError && (e.httpStatus === 409 || e.httpStatus === 404)) void refresh();
      }
    } finally {
      inFlight.current = false;
      setBusy(undefined);
    }
  }

  /** An action sent from part of the page, which says itself why it failed. */
  async function act(send: (token: string | null) => Promise<HandymanJob>) {
    try {
      apply(await send(getAccessToken()));
    } catch (e) {
      if (e instanceof ApiError && (e.httpStatus === 409 || e.httpStatus === 404)) void refresh();
      throw e;
    }
  }

  const accept = () =>
    run("accept", async () => {
      apply(await handymanJobsApi.accept(id, getAccessToken()));
      refreshAvailableCount();
    });
  const pass = () =>
    run("pass", async () => {
      await handymanJobsApi.pass(id, getAccessToken());
      refreshAvailableCount();
      leave();
    });

  const offer = () =>
    run("offer", async () => {
      const made = await handymanJobsApi.offer(id, state.status === "done" && state.data.urgency === "URGENT" ? offerEta : undefined, getAccessToken());
      if (state.status === "done") apply({ ...state.data, offered: true, offer: made });
      refreshAvailableCount();
    });
  const withdraw = () =>
    run("withdraw", async () => {
      await handymanJobsApi.withdrawOffer(id, getAccessToken());
      refreshAvailableCount();
      setLeft({ title: "You withdrew your offer", message: "The customer won’t see it any more. You can’t offer on this job again.", back: "Go to Work" });
    });

  const giveUp = (reason: ReleaseReason, note?: string) =>
    run("release", async () => {
      await handymanJobsApi.release(id, reason, note, getAccessToken());
      refreshAvailableCount();
      setLeft({ title: "You gave up this job", message: "It’s back with other handymen. Thanks for letting the customer know.", back: "Go to Work", held: true });
    });
  const confirmed = (action: ConfirmedAction) =>
    run(action, async () => {
      const token = getAccessToken();
      if (action === "CUSTOMER_NOT_HOME") {
        await handymanJobsApi.release(id, "CUSTOMER_NOT_HOME", undefined, token);
        setLeft({ title: "Job closed", message: "You closed it because no one was home. The customer is told why.", back: "Go to Work", held: true });
      } else if (action === "ON_THE_WAY") await travel.setOff(async () => apply(await handymanJobsApi.onTheWay(id, eta, getAccessToken())));
      else if (action === "ARRIVED") apply(await handymanJobsApi.arrived(id, token));
      else if (action === "START") apply(await handymanJobsApi.start(id, token));
      else apply(await handymanJobsApi.done(id, token));
    });

  if (left) {
    return frame(
      <>
        <Notice tone="info" title={left.title}>
          {left.message}
        </Notice>
        <Button label={left.back} onPress={leave} />
        {left.held ? <ReportEntry side="HANDYMAN" jobId={id} reported={false} /> : null}
      </>,
    );
  }
  // With the ref from the first render: on the web a ScrollView ignores one given to it later.
  if (state.status === "loading") {
    return (
      <JobFrame scrollRef={scroll}>
        <AppText tone="textMuted">Loading the job…</AppText>
      </JobFrame>
    );
  }
  if (state.status === "error") {
    const gone = state.error instanceof ApiError && (state.error.httpStatus === 404 || state.error.httpStatus === 400);
    return frame(
      gone ? (
        <>
          <Notice tone="info" title="Job not available">
            This job is no longer available to you.
          </Notice>
          <Button label="Go to Work" onPress={leave} />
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
  const canQuote = job.actions.includes("SEND_QUOTE");
  // Adjusted while rendering, so a form that can no longer be sent is never shown.
  if (quoting && !canQuote) {
    setQuoting(false);
    setFormClosed(true);
  }
  // A question about something the job no longer allows is dropped, not saved for later.
  if (confirming && !isLocalAsk(confirming) && !job.actions.includes(confirming as ConfirmedAction)) setConfirming(undefined);
  if (givingUp && !job.actions.includes("RELEASE")) setGivingUp(false);
  if (proposing && !job.actions.includes("PROPOSE_TIME")) setProposing(false);
  const startQuote = () => {
    setGivingUp(false);
    setProposing(false);
    setQuoting(true);
    setFormClosed(false);
    setError(undefined);
  };
  const stale = state.stale ? <StaleNote onRetry={refresh} /> : null;
  // Shown where the tap was: in the bottom bar when there is one, else at the top.
  const failure = error ? <Notice title={error.title}>{error.message}</Notice> : null;

  if (job.status !== "OPEN") {
    const step = nextStep(job.actions);
    // With nothing to do on the visit and no quote yet, quoting is the page's main action.
    const quoteFirst = !step && canQuote && !job.quote;
    // While giving up, the page's main action is put away: one thing to decide at a time.
    const bar = !quoting && !givingUp && !proposing && (!!step || quoteFirst);
    const asking = confirming && !isLocalAsk(confirming) ? (confirming as ConfirmedAction) : undefined;
    const copy = asking ? confirmCopy(asking, eta, isSharingSupported) : undefined;
    const content = (
      <>
        {stale}
        {formClosed ? (
          <Notice tone="info" title="The job changed">
            Your quote form was closed, as this job can’t take a quote now.
          </Notice>
        ) : null}
        {bar || givingUp ? null : failure}
        {quoting ? (
          <QuoteForm
            job={job}
            onClose={() => setQuoting(false)}
            onSend={async (input) => {
              await act((token) => handymanJobsApi.quote(id, input, token));
              setQuoting(false);
            }}
          />
        ) : null}
        <AssignedJob
          job={job}
          refresh={() => void refresh()}
          whenActions={
            isFinished(job.status) || quoting ? null : (
              <ProposeTime
                job={job}
                other={t("panel.theCustomer")}
                open={proposing}
                onOpenChange={(open) => {
                  setProposing(open);
                  if (open) setGivingUp(false);
                }}
                onPropose={(when) => act((token) => handymanJobsApi.proposeTime(id, when, token))}
              />
            )
          }
        >
          <TravelSharingNotice sharing={travel.state} onRetry={travel.retry} />
          <TimeProposal job={job} side="HANDYMAN" other={t("panel.theCustomer")} onAnswer={(answer, proposalId) => act((token) => handymanJobsApi.answerTime(id, answer, proposalId, token))} />
          <RatingSection who={t("panel.theCustomer")} myRating={job.myRating} canRate={job.actions.includes("RATE")} onRate={(stars) => act((token) => handymanJobsApi.rate(id, stars, token))} />
        </AssignedJob>
        {!quoting && canQuote && !quoteFirst ? <Button label={job.quote ? "Revise quote" : "Send a quote"} variant="secondary" onPress={startQuote} disabled={!!busy} /> : null}
        {!quoting && job.actions.includes("CUSTOMER_NOT_HOME") ? (
          <Button label="Customer not home" variant="warning" onPress={() => setConfirming("CUSTOMER_NOT_HOME")} disabled={!!busy} loading={busy === "CUSTOMER_NOT_HOME"} />
        ) : null}
        {givingUp ? failure : null}
        {!quoting && job.actions.includes("RELEASE") ? <GiveUpPanel
          open={givingUp}
          onOpenChange={(open) => {
            setGivingUp(open);
            if (open) setProposing(false);
          }} busy={!!busy} onGiveUp={(reason, note) => void giveUp(reason, note)} /> : null}
        {quoting ? null : <ReportEntry side="HANDYMAN" jobId={job.id} reported={job.reportOpen} />}
        <DangerDialog
          visible={!!asking}
          tone={copy?.tone}
          armDelayMs={CONFIRM_ARM_MS}
          title={copy?.title ?? ""}
          message={copy?.message ?? ""}
          confirmLabel={copy?.confirmLabel ?? ""}
          cancelLabel="Not yet"
          onConfirm={() => asking && void confirmed(asking)}
          onCancel={() => setConfirming(undefined)}
        />
      </>
    );
    const footer = bar ? (
      <BottomBar>
        {failure}
        {step === "ON_THE_WAY" ? (
          <View style={{ gap: space[2] }}>
            <AppText variant="xs" tone="textMuted">
              When will you get there? (optional)
            </AppText>
            <FilterChips label="Arrival estimate" options={ETA_OPTIONS} value={eta} onChange={(m) => setEta((was) => (was === m ? undefined : m))} disabled={!!busy} />
          </View>
        ) : null}
        {step ? (
          <Button label={STEP_LABEL[step]} onPress={() => setConfirming(step)} disabled={!!busy} loading={busy === step} />
        ) : (
          <Button label="Send quote" onPress={startQuote} disabled={!!busy} />
        )}
      </BottomBar>
    ) : undefined;
    return (
      <JobFrame scrollRef={scroll} footer={footer}>
        {content}
      </JobFrame>
    );
  }

  // The keys are only there when HandySG has offers on: then the customer chooses, so nobody accepts directly.
  const offers = offersOn(job);
  const offered = offers && job.offered === true;
  const enough = offers && !offered && job.enoughOffers === true;
  // My offer on this job is already closed (withdrawn, declined, not chosen): no way to offer again.
  const closedOffer = offers && job.offer && job.offer.status !== "ACTIVE" ? job.offer.status : undefined;
  const closedNote = closedOffer ? CLOSED_OFFER_NOTE[closedOffer] : undefined;
  const canOffer = offers && !offered && !enough && !closedOffer;
  const urgent = job.urgency === "URGENT";
  const needsEta = urgent && !offerEta;
  const inBar = offers ? canOffer || (enough && !closedOffer) : job.actions.includes("ACCEPT");
  const myEta = job.offer?.etaMinutes;

  return frame(
    <>
      {stale}
      {inBar ? null : failure}
      <PreviewJob job={job} />
      {closedNote ? <Notice tone="info">{closedNote}</Notice> : null}
      {offered ? (
        <>
          <Notice tone="info" title="You offered. Waiting for the customer.">
            {`${myEta ? `You said you can be there in about ${etaText(myEta)}. ` : ""}The customer chooses from the offers they get. You can send or change your quote under My offers.`}
          </Notice>
          <Button label="Withdraw offer" variant="warning" onPress={() => setConfirming("withdraw")} disabled={!!busy} loading={busy === "withdraw"} />
        </>
      ) : null}
      {!offered && job.actions.includes("PASS") ? <Button label="Not for me" variant="secondary" onPress={() => setConfirming("pass")} disabled={!!busy} loading={busy === "pass"} /> : null}
      <DangerDialog
        visible={confirming === "offer"}
        tone="primary"
        armDelayMs={CONFIRM_ARM_MS}
        title="Offer to do this job?"
        message={`${urgent && offerEta ? `You’ll say you can be there in about ${etaText(offerEta)}. ` : ""}The customer sees your username, licence type, rating and jobs done, then chooses. Nothing is locked to you until they choose you. You can withdraw until then, but you can’t offer on this job again.`}
        confirmLabel="Yes, offer"
        cancelLabel="Not yet"
        onConfirm={() => void offer()}
        onCancel={() => setConfirming(undefined)}
      />
      <DangerDialog
        visible={confirming === "withdraw"}
        tone="warning"
        armDelayMs={CONFIRM_ARM_MS}
        title={WITHDRAW_TITLE}
        message={WITHDRAW_MESSAGE}
        confirmLabel="Yes, withdraw"
        cancelLabel="Keep offer"
        onConfirm={() => void withdraw()}
        onCancel={() => setConfirming(undefined)}
      />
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
    offers ? (
      canOffer || (enough && !closedOffer) ? (
        <BottomBar>
          {failure}
          {canOffer && urgent ? (
            <View style={{ gap: space[2] }}>
              <AppText variant="xs" tone="textMuted">
                When can you get there?
              </AppText>
              <FilterChips label="Arrival estimate" options={OFFER_ETA_OPTIONS} value={offerEta} onChange={setOfferEta} disabled={!!busy} />
            </View>
          ) : null}
          <Button label="Offer to do this job" onPress={() => setConfirming("offer")} disabled={enough || !!busy || needsEta} loading={busy === "offer"} />
          {enough ? (
            <AppText variant="sm" tone="textMuted">
              {ENOUGH_OFFERS_TEXT}
            </AppText>
          ) : needsEta ? (
            <AppText variant="sm" tone="textMuted">
              Choose when you can get there first.
            </AppText>
          ) : null}
        </BottomBar>
      ) : undefined
    ) : job.actions.includes("ACCEPT") ? (
      <BottomBar>
        {failure}
        <Button label="Accept job" onPress={() => setConfirming("accept")} disabled={!!busy} loading={busy === "accept"} />
      </BottomBar>
    ) : undefined,
  );
}
