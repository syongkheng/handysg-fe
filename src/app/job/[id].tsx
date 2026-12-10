import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { View, type LayoutChangeEvent, type ScrollViewInstance } from "react-native";
import { ApiError } from "@/api/ApiError";
import { authApi, type SavedAddress } from "@/api/auth";
import { jobsApi, type CancelReason, type CustomerJob, type JobOptions, type UpdateJobInput } from "@/api/jobs";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppBar, AppText, Button, Card, EditPencil, Screen, Section, StatusPill, TextField, TextLink } from "@/components";
import { SignedInOnly } from "@/features/account/SignedInOnly";
import { MessagesRow } from "@/features/chat/MessagesRow";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { AddressPicker } from "@/features/jobs/AddressPicker";
import { CancelJob } from "@/features/jobs/CancelJob";
import { CollapsibleSection } from "@/features/jobs/CollapsibleSection";
import { DoneDecision } from "@/features/jobs/DoneDecision";
import { lastEvent } from "@/features/jobs/events";
import { ReportEntry } from "@/features/report/ReportEntry";
import { ReleasedNotice } from "@/features/jobs/ReleasedNotice";
import { HandymanCard } from "@/features/jobs/HandymanCard";
import { cancellationMessage, formatAddress, formatFee, formatPostedAt, handymanName, isFinished, jobStatusPill, jobStepIndex, jobWaitingFor, tradeName, whenLabel } from "@/features/jobs/jobFormat";
import { NextStepCard, type NextStepTarget } from "@/features/jobs/NextStepCard";
import { ProposeTime } from "@/features/jobs/ProposeTime";
import { QuoteSection, type QuoteAnswer } from "@/features/jobs/QuoteSection";
import { RatingSection } from "@/features/jobs/RatingSection";
import { StaffCloseNote } from "@/features/jobs/StaffCloseNote";
import { StaleNote } from "@/features/jobs/StaleNote";
import { Timeline } from "@/features/jobs/Timeline";
import { WaitingCard } from "@/features/jobs/WaitingCard";
import { TimeProposal } from "@/features/jobs/TimeProposal";
import { JOB_POLL_MS, useLiveData } from "@/features/jobs/useLiveData";
import { VisitBanner } from "@/features/jobs/VisitBanner";
import { WhenPicker, type WhenValue } from "@/features/jobs/WhenPicker";
import { EDIT_BLOCKED_NOTE, offersOn } from "@/features/offers/offerText";
import { OffersSection } from "@/features/offers/OffersSection";
import { useOpenedFrom } from "@/features/notify/useOpenedFrom";
import { JobPhotos } from "@/features/photos/JobPhotos";
import { useOpenOnce } from "@/hooks/useOpenOnce";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { space } from "@/theme";

type EditField = "description" | "when" | "address";

/**
 * One of the customer's jobs (wireframe A-Job): where it has got to, who accepted, the quote to
 * answer, and what, when and where. While the job is open (no handyman yet), the problem, when and
 * address each have a pencil to edit just that field. What can be done comes from the job's
 * `actions`; the server checks every one.
 */
export default function JobDetailScreen() {
  const from = useOpenedFrom("Jobs", "/jobs");
  const scrollRef = useRef<ScrollViewInstance>(null);
  return (
    <Screen keyboardInsets scrollRef={scrollRef} header={<AppBar title="Job details" {...from} />} gap={space[6]}>
      <SignedInOnly reason="see your jobs">
        <JobDetail scrollRef={scrollRef} />
      </SignedInOnly>
    </Screen>
  );
}

function JobDetail({ scrollRef }: { scrollRef: RefObject<ScrollViewInstance | null> }) {
  const { id, to } = useLocalSearchParams<{ id: string; to?: string }>();
  const { getAccessToken } = useSessionActions();
  const open = useOpenOnce();
  const { state, refresh, reload, apply } = useLiveData(
    useCallback((signal: AbortSignal) => jobsApi.get(id ?? "", getAccessToken(), signal), [id, getAccessToken]),
    (job) => (isFinished(job.status) ? undefined : JOB_POLL_MS),
    { signals: id },
  );

  // Editing: one field at a time. Options (slots, lengths) and saved addresses load on the first edit.
  const [editing, setEditing] = useState<EditField>();
  const [options, setOptions] = useState<JobOptions>();
  const [addresses, setAddresses] = useState<SavedAddress[]>();
  const [description, setDescription] = useState("");
  const [when, setWhen] = useState<WhenValue>({ urgency: "SCHEDULED" });
  const [addressId, setAddressId] = useState<string>();
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const [cancelling, setCancelling] = useState(false);
  const [proposing, setProposing] = useState(false);
  /** The job details are open by default only while the job is OPEN; the customer's own choice wins. */
  const [detailsChoice, setDetailsChoice] = useState<boolean>();
  /** Where the parts the next-step card points at start, so its button can bring them into view. */
  const [anchors, setAnchors] = useState<Partial<Record<NextStepTarget | "rating", number>>>({});
  const reduceMotion = useReducedMotion();
  const anchor = (target: NextStepTarget | "rating") => ({
    onLayout: (e: LayoutChangeEvent) => {
      const y = e.nativeEvent.layout.y;
      setAnchors((a) => (a[target] === y ? a : { ...a, [target]: y }));
    },
  });
  const goTo = (target: NextStepTarget) => scrollRef.current?.scrollTo({ y: Math.max(0, (anchors[target] ?? 0) - space[4]), animated: !reduceMotion });

  /** Opened from an offer notice: bring the offers into view once, when the page knows where they are. */
  const scrolledToOffers = useRef(false);
  const landingAt = to === "offers" ? anchors.offers : to === "rating" ? anchors.rating : undefined;
  useEffect(() => {
    if (landingAt === undefined || scrolledToOffers.current) return;
    scrolledToOffers.current = true;
    scrollRef.current?.scrollTo({ y: Math.max(0, landingAt - space[4]), animated: false });
  }, [landingAt, scrollRef]);

  /** The editor was open when the job stopped being editable. */
  const [editClosed, setEditClosed] = useState(false);

  // Reloaded on focus: a new address may have been added for the picker.
  useFocusEffect(
    useCallback(() => {
      let live = true;
      authApi
        .listAddresses(getAccessToken())
        .then((a) => live && setAddresses(a))
        // The address editor keeps showing "Loading…"; the next visit asks again.
        .catch(() => {});
      return () => {
        live = false;
      };
    }, [getAccessToken]),
  );

  // Adjusted while rendering, so an editor for a job that can't be edited (or that offers now block) is never shown.
  if (editing && state.status === "done" && (!state.data.actions.includes("EDIT") || (state.data.status === "OPEN" && (state.data.offerCount ?? 0) > 0))) {
    setEditing(undefined);
    setEditClosed(true);
  }

  if (state.status === "loading") return <AppText tone="textMuted">Loading the job…</AppText>;
  if (state.status === "error") {
    const notFound = state.error instanceof ApiError && (state.error.httpStatus === 404 || state.error.httpStatus === 400);
    return notFound ? (
      <Notice title="Job not found">This job doesn’t exist, or it isn’t yours.</Notice>
    ) : (
      <>
        <Notice title="Couldn’t load the job">{authErrorMessage(state.error)}</Notice>
        <Button label="Try again" variant="secondary" onPress={reload} />
      </>
    );
  }

  // A form for something the job no longer allows is closed (it says so itself).
  if (proposing && !state.data.actions.includes("PROPOSE_TIME")) setProposing(false);

  const job = state.data;
  const pill = jobStatusPill(job);
  const offering = offersOn(job);
  // Offers wait on the job: the server refuses edits (409 job_has_offers), so the pencils go and one line says why.
  const holdsOffers = offering && (job.offerCount ?? 0) > 0;
  const editable = job.actions.includes("EDIT") && !holdsOffers;
  const finished = isFinished(job.status);
  const handover = job.status === "OPEN" ? lastEvent(job.events, "RELEASED", "ACCEPTED") : undefined;
  const released = handover?.type === "RELEASED" ? handover : undefined;
  const trade = tradeName(job.trade).toLowerCase();
  // Anyone ever accepted it? Only then is there something to report.
  const reportable = !!job.handyman || !!lastEvent(job.events, "ACCEPTED");

  function startEdit(field: EditField) {
    setEditing(field);
    setTried(false);
    setError(undefined);
    setEditClosed(false);
    setDescription(job.description);
    setWhen({ urgency: job.urgency, date: job.scheduledDate ?? undefined, timeSlot: job.timeSlot ?? undefined });
    setAddressId(undefined);
    if (!options) {
      jobsApi
        .options(getAccessToken())
        .then(setOptions)
        .catch((e) => setError(authErrorMessage(e)));
    }
  }

  const min = options?.descriptionMin ?? 1;
  const max = options?.descriptionMax ?? 1000;
  const fieldError =
    editing === "description" && description.trim().length < min
      ? `Tell the ${trade} a bit more (at least ${min} characters).`
      : editing === "when" && when.urgency === "SCHEDULED" && (!when.date || !options?.dates.some((d) => d.date === when.date))
        ? "Pick a day."
        : editing === "when" && when.urgency === "SCHEDULED" && !options?.dates.find((d) => d.date === when.date)?.timeSlots.includes(when.timeSlot!)
          ? "Pick a time."
        : editing === "address" && !addressId
          ? "Pick an address."
          : undefined;

  async function save() {
    setTried(true);
    if (fieldError) return;
    const changes: UpdateJobInput =
      editing === "description"
        ? { description: description.trim() }
        : editing === "when"
          ? { urgency: when.urgency, ...(when.urgency === "SCHEDULED" ? { scheduledDate: when.date, timeSlot: when.timeSlot } : {}) }
          : { addressId };
    setSaving(true);
    setError(undefined);
    try {
      const updated = await jobsApi.update(job.id, changes, getAccessToken());
      apply(updated);
      setEditing(undefined);
    } catch (e) {
      setError(authErrorMessage(e));
      // Accepted (or cancelled) meanwhile: reload, so the pencils disappear and the status is current.
      if (e instanceof ApiError && e.httpStatus === 409) {
        setEditing(undefined);
        void refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function cancelJob(reason?: CancelReason) {
    setCancelling(true);
    setError(undefined);
    // Closed on purpose, so it needs no "the job changed" notice.
    setEditing(undefined);
    try {
      apply(await jobsApi.cancel(job.id, getAccessToken(), reason));
    } catch (e) {
      setError(authErrorMessage(e));
      if (e instanceof ApiError && e.httpStatus === 409) void refresh();
    } finally {
      setCancelling(false);
    }
  }

  /** An action on the job: shows the answer, or reloads if the job had moved on, and lets the caller say why. */
  async function act(send: (token: string | null) => Promise<CustomerJob>) {
    try {
      apply(await send(getAccessToken()));
    } catch (e) {
      if (e instanceof ApiError && e.httpStatus === 409) void refresh();
      throw e;
    }
  }

  const answerQuote = (answer: QuoteAnswer, quoteId: string) =>
    act((token) => (answer === "approve" ? jobsApi.approveQuote(job.id, quoteId, token) : jobsApi.declineQuote(job.id, quoteId, token)));

  const editActions = (
    <View style={{ gap: space[2] }}>
      {tried && fieldError ? (
        <AppText variant="xs" tone="danger" accessibilityLiveRegion="polite">
          {fieldError}
        </AppText>
      ) : null}
      <View style={{ flexDirection: "row", gap: space[3] }}>
        <View style={{ flex: 1 }}>
          <Button label="Discard" variant="secondary" height="compact" onPress={() => setEditing(undefined)} disabled={saving} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label="Save" height="compact" onPress={save} loading={saving} disabled={!options} />
        </View>
      </View>
    </View>
  );

  const detailsOpen = !!editing || (detailsChoice ?? job.status === "OPEN");

  return (
    <>
      <NextStepCard job={job} onGo={goTo} />

      {/* Directly under the card the button points at; with none waiting it is out of the layout (no empty gap). */}
      {holdsOffers ? (
        <View {...anchor("offers")}>
          <OffersSection job={job} onChosen={apply} onChanged={() => void refresh()} />
        </View>
      ) : null}

      <View style={{ gap: space[3] }}>
        <StatusPill label={pill.label} tone={pill.tone} icon={pill.icon} />
        <AppText variant="2xl" accessibilityRole="header">
          {`${tradeName(job.trade)} job`}
        </AppText>
        <AppText tone="textMuted">{`Posted ${formatPostedAt(job.createdAt)}`}</AppText>
      </View>

      {state.stale ? <StaleNote onRetry={refresh} /> : null}
      {editClosed ? (
        <Notice tone="info" title="The job changed">
          Editing was closed, as this job can’t be edited now.
        </Notice>
      ) : null}
      {released ? <ReleasedNotice event={released} trade={trade} /> : null}

      {job.status === "CANCELLED" ? (
        <Notice tone="info" title={pill.label}>
          {cancellationMessage(job)}
        </Notice>
      ) : (
        <Card>
          <Timeline current={jobStepIndex(job)} waitingFor={jobWaitingFor(job)} />
          <WaitingCard job={job} />
        </Card>
      )}

      {error && !editing ? <Notice title="Couldn’t update the job">{error}</Notice> : null}

      {!finished && job.handyman?.available === false ? (
        <Notice tone="warning" title={`Your ${trade} can’t carry on right now`}>
          If the job is stuck, use “Report a problem” below so HandySG staff can help.
        </Notice>
      ) : null}

      <StaffCloseNote events={job.events} />

      <VisitBanner job={job} />

      <TimeProposal {...anchor("time")} job={job} side="CUSTOMER" other={`your ${trade}`} onAnswer={(answer, proposalId) => act((token) => jobsApi.answerTime(job.id, answer, proposalId, token))} />

      {job.actions.includes("CONFIRM_DONE") || job.actions.includes("NOT_DONE") ? (
        <View {...anchor("done")}>
          <DoneDecision
            // A new "done" from the handyman is a new question.
            key={job.statusChangedAt}
            who={job.handyman ? handymanName(job.handyman) : `Your ${trade}`}
            trade={trade}
            canConfirm={job.actions.includes("CONFIRM_DONE")}
            canSendBack={job.actions.includes("NOT_DONE")}
            onConfirm={() => act((token) => jobsApi.confirmDone(job.id, token))}
            onSendBack={(note) => act((token) => jobsApi.notDone(job.id, note, token))}
          />
        </View>
      ) : null}

      <RatingSection who={`your ${trade}`} myRating={job.myRating} canRate={job.actions.includes("RATE")} onRate={(stars) => act((token) => jobsApi.rate(job.id, stars, token))} onLayout={anchor("rating").onLayout} />

      {/* Always mounted (it keeps what the customer last saw); with no quote it is out of the layout, so it adds no gap. */}
      <View {...anchor("quote")} style={{ display: job.quote || job.approvedQuote ? "flex" : "none" }}>
        <QuoteSection job={job} onAnswer={answerQuote} />
      </View>

      {job.handyman ? (
        <Section title="Your handyman">
          <HandymanCard handyman={job.handyman} />
          {/* Always there: while nothing can be sent (finished, or the handyman suspended) the history stays readable. */}
          <MessagesRow label={job.canMessage ? `Message your ${trade}` : "Read your messages"} unread={job.unreadMessages ?? 0} onPress={() => open({ pathname: "/job/[id]/messages", params: { id: job.id } })} />
        </Section>
      ) : null}

      <CollapsibleSection title="Job details" expanded={detailsOpen} locked={!!editing} onToggle={() => setDetailsChoice(!detailsOpen)}>
        {holdsOffers ? (
          <AppText variant="xs" tone="textMuted">
            {EDIT_BLOCKED_NOTE}
          </AppText>
        ) : null}
        <EditableSection title="The problem" canEdit={editable && !editing} onEdit={() => startEdit("description")}>
          {editing === "description" ? (
            <Card>
              <TextField
                label="Describe the problem"
                value={description}
                onChangeText={(t) => setDescription(t.slice(0, max))}
                multiline
                maxLength={max}
                autoFocus
                helper={`Don’t include your address or phone number. ${description.length}/${max}`}
              />
              {error ? <Notice title="Couldn’t save">{error}</Notice> : null}
              {editActions}
            </Card>
          ) : (
            <Card>
              <AppText>{job.description}</AppText>
            </Card>
          )}
        </EditableSection>

        <JobPhotos job={job} onJob={apply} refresh={() => void refresh()} />

        <EditableSection title="When" canEdit={editable && !editing} onEdit={() => startEdit("when")}>
          {editing === "when" ? (
            <Card>
              {options ? (
                <WhenPicker
                  options={options}
                  value={when}
                  tradeName={trade}
                  framed={false}
                  onChange={setWhen}
                />
              ) : (
                <AppText tone="textMuted">Loading…</AppText>
              )}
              {error ? <Notice title="Couldn’t save">{error}</Notice> : null}
              {editActions}
            </Card>
          ) : (
            <Card>
              <AppText weight={600}>{whenLabel(job)}</AppText>
            </Card>
          )}
        </EditableSection>

        <EditableSection title="Address" canEdit={editable && !editing} onEdit={() => startEdit("address")}>
          {editing === "address" ? (
            <Card>
              {addresses ? <AddressPicker addresses={addresses} selectedId={addressId} onSelect={setAddressId} /> : <AppText tone="textMuted">Loading…</AppText>}
              {error ? <Notice title="Couldn’t save">{error}</Notice> : null}
              {editActions}
            </Card>
          ) : (
            <Card>
              <View style={{ gap: space[1] }}>
                <AppText weight={600}>{formatAddress(job.address)}</AppText>
                {job.address.line2 ? <AppText tone="textMuted">{job.address.line2}</AppText> : null}
                <AppText tone="textMuted">{`Singapore ${job.address.postalCode}`}</AppText>
              </View>
              <AppText variant="xs" tone="textMuted">
                {finished || job.status === "DONE" ? "Handymen can’t see this address now." : "Only the handyman who accepts this job sees the address, and only until the job is done."}
              </AppText>
            </Card>
          )}
        </EditableSection>

        {job.quote || job.approvedQuote ? null : (
          <EditableSection title="Cost" canEdit={false}>
            <Card>
              <View style={{ flexDirection: "row", justifyContent: "space-between", gap: space[3] }}>
                <AppText>Call-out fee</AppText>
                <AppText weight={600}>{formatFee(job.callOutFeeCents)}</AppText>
              </View>
              <AppText variant="xs" tone="textMuted">
                The repair cost is quoted by the handyman. You approve it before any work starts. HandySG doesn’t take payment in the app yet: pay the handyman directly after the job is done.
              </AppText>
            </Card>
          </EditableSection>
        )}
      </CollapsibleSection>

      {finished ? null : (
        <ProposeTime job={job} other={`your ${trade}`} open={proposing} onOpenChange={setProposing} onPropose={(when) => act((token) => jobsApi.proposeTime(job.id, when, token))} />
      )}

      {job.actions.includes("CANCEL") && !editing ? (
        // Keyed: a new handyman, or none any more, starts it afresh, with nothing half-chosen.
        <CancelJob key={job.handyman ? `held:${job.handyman.username}` : "open"} trade={trade} accepted={!!job.handyman} busy={cancelling} onCancel={(reason) => void cancelJob(reason)} />
      ) : null}

      {finished ? (
        <Button
          label="Book again"
          variant="secondary"
          onPress={() => open({ pathname: "/book/[trade]", params: { trade: job.trade.toLowerCase(), again: job.id } })}
        />
      ) : null}

      {reportable ? <ReportEntry side="CUSTOMER" jobId={job.id} reported={job.reportOpen} /> : null}
      <View style={{ alignItems: "center" }}>
        <TextLink label="Need help with this job?" onPress={() => open({ pathname: "/help", params: { job: job.id } })} />
      </View>
    </>
  );
}

/**
 * A titled section (like Section). With `canEdit`, a small pencil sits at the right end of the title row, about
 * the size of the heading text, and opens just this field for editing.
 */
function EditableSection({ title, canEdit, onEdit, children }: { title: string; canEdit: boolean; onEdit?: () => void; children: ReactNode }) {
  return (
    <View style={{ gap: space[3] }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space[2] }}>
        <AppText variant="md" weight={600} accessibilityRole="header">
          {title}
        </AppText>
        {canEdit && onEdit ? (
          <EditPencil label={`Edit ${title.replace(/^The /, "the ").toLowerCase()}`} onPress={onEdit} />
        ) : null}
      </View>
      {children}
    </View>
  );
}
