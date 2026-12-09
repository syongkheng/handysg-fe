import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState, type ReactNode } from "react";
import { View } from "react-native";
import { ApiError } from "@/api/ApiError";
import { authApi, type SavedAddress } from "@/api/auth";
import { jobsApi, type CancelReason, type CustomerJob, type JobOptions, type UpdateJobInput } from "@/api/jobs";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppBar, AppText, Button, Card, EditPencil, Screen, Section, StatusPill, TextField } from "@/components";
import { SignedInOnly } from "@/features/account/SignedInOnly";
import { MessagesRow } from "@/features/chat/MessagesRow";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { AddressPicker } from "@/features/jobs/AddressPicker";
import { CancelJob } from "@/features/jobs/CancelJob";
import { DoneDecision } from "@/features/jobs/DoneDecision";
import { lastEvent } from "@/features/jobs/events";
import { ReportEntry } from "@/features/report/ReportEntry";
import { ReleasedNotice } from "@/features/jobs/ReleasedNotice";
import { HandymanCard } from "@/features/jobs/HandymanCard";
import { cancellationMessage, formatAddress, formatFee, expiryLine, formatPostedAt, handymanName, isFinished, jobStatusPill, jobStepIndex, jobWaitingFor, tradeName, whenLabel } from "@/features/jobs/jobFormat";
import { ProposeTime } from "@/features/jobs/ProposeTime";
import { QuoteSection, type QuoteAnswer } from "@/features/jobs/QuoteSection";
import { RatingSection } from "@/features/jobs/RatingSection";
import { StaffCloseNote } from "@/features/jobs/StaffCloseNote";
import { StaleNote } from "@/features/jobs/StaleNote";
import { Timeline } from "@/features/jobs/Timeline";
import { TimeProposal } from "@/features/jobs/TimeProposal";
import { JOB_POLL_MS, useLiveData } from "@/features/jobs/useLiveData";
import { VisitBanner } from "@/features/jobs/VisitBanner";
import { WhenPicker, type WhenValue } from "@/features/jobs/WhenPicker";
import { useOpenedFrom } from "@/features/notify/useOpenedFrom";
import { JobPhotos } from "@/features/photos/JobPhotos";
import { useOpenOnce } from "@/hooks/useOpenOnce";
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
  return (
    <Screen keyboardInsets header={<AppBar title="Job details" {...from} />} gap={space[6]}>
      <SignedInOnly reason="see your jobs">
        <JobDetail />
      </SignedInOnly>
    </Screen>
  );
}

function JobDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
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

  // Adjusted while rendering, so an editor for a job that can't be edited is never shown.
  if (editing && state.status === "done" && !state.data.actions.includes("EDIT")) {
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
  const editable = job.actions.includes("EDIT");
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

  return (
    <>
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
          {job.status === "OPEN" && job.expiresDt ? <AppText>{expiryLine(job.expiresDt)}</AppText> : null}
          {editable ? (
            <AppText variant="xs" tone="textMuted">
              Once one accepts, the job is locked to them and they send you a quote. Until then, you can edit or cancel it.
            </AppText>
          ) : null}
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

      <TimeProposal job={job} side="CUSTOMER" other={`your ${trade}`} onAnswer={(answer, proposalId) => act((token) => jobsApi.answerTime(job.id, answer, proposalId, token))} />

      {job.actions.includes("CONFIRM_DONE") || job.actions.includes("NOT_DONE") ? (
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
      ) : null}

      <RatingSection who={`your ${trade}`} myRating={job.myRating} canRate={job.actions.includes("RATE")} onRate={(stars) => act((token) => jobsApi.rate(job.id, stars, token))} />

      <QuoteSection job={job} onAnswer={answerQuote} />

      {job.handyman ? (
        <Section title="Your handyman">
          <HandymanCard handyman={job.handyman} />
          {/* Always there: while nothing can be sent (finished, or the handyman suspended) the history stays readable. */}
          <MessagesRow label={job.canMessage ? `Message your ${trade}` : "Read your messages"} unread={job.unreadMessages ?? 0} onPress={() => open({ pathname: "/job/[id]/messages", params: { id: job.id } })} />
        </Section>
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

      {finished ? null : (
        <ProposeTime job={job} other={`your ${trade}`} open={proposing} onOpenChange={setProposing} onPropose={(when) => act((token) => jobsApi.proposeTime(job.id, when, token))} />
      )}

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
