import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { View, type LayoutChangeEvent, type ScrollViewInstance } from "react-native";
import { ApiError } from "@/api/ApiError";
import { authApi, type SavedAddress } from "@/api/auth";
import { jobsApi, type CancelReason, type CustomerJob, type JobOptions, type UpdateJobInput } from "@/api/jobs";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppBar, AppText, Button, Card, EditPencil, Screen, Section, StatusPill, TextField, TextLink } from "@/components";
import { SignedInOnly } from "@/features/account/SignedInOnly";
import { StatementLink } from "@/features/statements/StatementLink";
import { FavouriteActions } from "@/features/favourites/FavouriteActions";
import { favouritesOn } from "@/features/favourites/favouriteText";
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
import { editBlockedNote, offersOn } from "@/features/offers/offerText";
import { OffersSection } from "@/features/offers/OffersSection";
import { useOpenedFrom } from "@/features/notify/useOpenedFrom";
import { JobPhotos } from "@/features/photos/JobPhotos";
import { useOpenOnce } from "@/hooks/useOpenOnce";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useT } from "@/i18n";
import { space } from "@/theme";

type EditField = "description" | "when" | "address";

/**
 * One of the customer's jobs (wireframe A-Job): where it has got to, who accepted, the quote to
 * answer, and what, when and where. While the job is open (no handyman yet), the problem, when and
 * address each have a pencil to edit just that field. What can be done comes from the job's
 * `actions`; the server checks every one.
 */
const PL = { PLUMBER: "trade.pl.PLUMBER", ELECTRICIAN: "trade.pl.ELECTRICIAN", LOCKSMITH: "trade.pl.LOCKSMITH" } as const;

export default function JobDetailScreen() {
  const { t } = useT();
  const from = useOpenedFrom(t("nav.jobs"), "/jobs");
  const scrollRef = useRef<ScrollViewInstance>(null);
  return (
    <Screen keyboardInsets scrollRef={scrollRef} header={<AppBar title={t("jobs.title")} {...from} />} gap={space[6]}>
      <SignedInOnly reason="see your jobs">
        <JobDetail scrollRef={scrollRef} />
      </SignedInOnly>
    </Screen>
  );
}

function JobDetail({ scrollRef }: { scrollRef: RefObject<ScrollViewInstance | null> }) {
  const { t } = useT();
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

  if (state.status === "loading") return <AppText tone="textMuted">{t("jobs.loading")}</AppText>;
  if (state.status === "error") {
    const notFound = state.error instanceof ApiError && (state.error.httpStatus === 404 || state.error.httpStatus === 400);
    return notFound ? (
      <Notice title={t("jobs.notFoundTitle")}>{t("jobs.notFoundBody")}</Notice>
    ) : (
      <>
        <Notice title={t("jobs.cantLoadJob")}>{authErrorMessage(state.error)}</Notice>
        <Button label={t("common.tryAgain")} variant="secondary" onPress={reload} />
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
      ? t("jobs.tellMore", { trade, min })
      : editing === "when" && when.urgency === "SCHEDULED" && (!when.date || !options?.dates.some((d) => d.date === when.date))
        ? t("jobs.pickDay")
        : editing === "when" && when.urgency === "SCHEDULED" && !options?.dates.find((d) => d.date === when.date)?.timeSlots.includes(when.timeSlot!)
          ? t("jobs.pickTime")
        : editing === "address" && !addressId
          ? t("jobs.pickAddress")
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
          <Button label={t("common.discard")} variant="secondary" height="compact" onPress={() => setEditing(undefined)} disabled={saving} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label={t("common.save")} height="compact" onPress={save} loading={saving} disabled={!options} />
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
          {t("jobs.jobOfTrade", { trade: tradeName(job.trade) })}
        </AppText>
        <AppText tone="textMuted">{t("jobpage.posted", { when: formatPostedAt(job.createdAt) })}</AppText>
        {job.status === "OPEN" && job.preferredHandyman ? (
          <View style={{ gap: space[1] }}>
            <AppText weight={600}>{t("favs.with", { name: job.preferredHandyman.username })}</AppText>
            <AppText variant="xs" tone="textMuted">
              {t("favs.chipNote", { name: job.preferredHandyman.username })}
            </AppText>
          </View>
        ) : null}
      </View>

      {state.stale ? <StaleNote onRetry={refresh} /> : null}
      {editClosed ? (
        <Notice tone="info" title={t("jobs.changedTitle")}>
          {t("jobs.editClosed")}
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

      {error && !editing ? <Notice title={t("jobs.cantUpdate")}>{error}</Notice> : null}

      {!finished && job.handyman?.available === false ? (
        <Notice tone="warning" title={t("jobs.cantCarryOn", { trade })}>
          {t("jobs.stuckHelp")}
        </Notice>
      ) : null}

      <StaffCloseNote events={job.events} />

      <VisitBanner job={job} />

      <TimeProposal {...anchor("time")} job={job} side="CUSTOMER" other={t("panel.yourTrade", { trade })} onAnswer={(answer, proposalId) => act((token) => jobsApi.answerTime(job.id, answer, proposalId, token))} />

      {job.actions.includes("CONFIRM_DONE") || job.actions.includes("NOT_DONE") ? (
        <View {...anchor("done")}>
          <DoneDecision
            // A new "done" from the handyman is a new question.
            key={job.statusChangedAt}
            who={job.handyman ? handymanName(job.handyman) : t("panel.yourTradeCap", { trade })}
            trade={trade}
            canConfirm={job.actions.includes("CONFIRM_DONE")}
            canSendBack={job.actions.includes("NOT_DONE")}
            onConfirm={() => act((token) => jobsApi.confirmDone(job.id, token))}
            onSendBack={(note) => act((token) => jobsApi.notDone(job.id, note, token))}
          />
        </View>
      ) : null}

      <RatingSection who={t("panel.yourTrade", { trade })} myRating={job.myRating} canRate={job.actions.includes("RATE")} onRate={(stars) => act((token) => jobsApi.rate(job.id, stars, token))} onLayout={anchor("rating").onLayout} />

      {/* Always mounted (it keeps what the customer last saw); with no quote it is out of the layout, so it adds no gap. */}
      <View {...anchor("quote")} style={{ display: job.quote || job.approvedQuote ? "flex" : "none" }}>
        <QuoteSection job={job} onAnswer={answerQuote} />
      </View>

      {job.handyman ? (
        <Section title={t("jobs.yourHandyman")}>
          <HandymanCard handyman={job.handyman} />
          {/* Always there: while nothing can be sent (finished, or the handyman suspended) the history stays readable. */}
          <MessagesRow label={job.canMessage ? t("jobs.messageTrade", { trade }) : t("jobs.readMessages")} unread={job.unreadMessages ?? 0} onPress={() => open({ pathname: "/job/[id]/messages", params: { id: job.id } })} />
          {favouritesOn(job) ? (
            <FavouriteActions job={job} onBookAgain={(favourite) => open({ pathname: "/book/[trade]", params: { trade: job.trade.toLowerCase(), favourite, from: job.id } })} />
          ) : null}
        </Section>
      ) : null}

      <StatementLink side="CUSTOMER" jobId={job.id} status={job.status} />

      <CollapsibleSection title={t("jobs.details")} expanded={detailsOpen} locked={!!editing} onToggle={() => setDetailsChoice(!detailsOpen)}>
        {holdsOffers ? (
          <AppText variant="xs" tone="textMuted">
            {editBlockedNote()}
          </AppText>
        ) : null}
        <EditableSection title={t("jobs.theProblem")} canEdit={editable && !editing} onEdit={() => startEdit("description")}>
          {editing === "description" ? (
            <Card>
              <TextField
                label={t("jobs.describe")}
                value={description}
                onChangeText={(t) => setDescription(t.slice(0, max))}
                multiline
                maxLength={max}
                autoFocus
                helper={t("jobs.describeHelper", { length: String(description.length), max: String(max) })}
              />
              {error ? <Notice title={t("jobs.cantSave")}>{error}</Notice> : null}
              {editActions}
            </Card>
          ) : (
            <Card>
              <AppText>{job.description}</AppText>
            </Card>
          )}
        </EditableSection>

        <JobPhotos job={job} onJob={apply} refresh={() => void refresh()} />

        <EditableSection title={t("jobs.when")} canEdit={editable && !editing} onEdit={() => startEdit("when")}>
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
                <AppText tone="textMuted">{t("common.loading")}</AppText>
              )}
              {error ? <Notice title={t("jobs.cantSave")}>{error}</Notice> : null}
              {editActions}
            </Card>
          ) : (
            <Card>
              <AppText weight={600}>{whenLabel(job)}</AppText>
            </Card>
          )}
        </EditableSection>

        <EditableSection title={t("jobs.address")} canEdit={editable && !editing} onEdit={() => startEdit("address")}>
          {editing === "address" ? (
            <Card>
              {addresses ? <AddressPicker addresses={addresses} selectedId={addressId} onSelect={setAddressId} /> : <AppText tone="textMuted">{t("common.loading")}</AppText>}
              {error ? <Notice title={t("jobs.cantSave")}>{error}</Notice> : null}
              {editActions}
            </Card>
          ) : (
            <Card>
              <View style={{ gap: space[1] }}>
                <AppText weight={600}>{formatAddress(job.address)}</AppText>
                {job.address.line2 ? <AppText tone="textMuted">{job.address.line2}</AppText> : null}
                <AppText tone="textMuted">{t("jobs.singaporePostal", { postal: job.address.postalCode })}</AppText>
              </View>
              <AppText variant="xs" tone="textMuted">
                {finished || job.status === "DONE" ? t("jobs.addressHiddenNow") : t("jobs.addressPrivacy")}
              </AppText>
            </Card>
          )}
        </EditableSection>

        {job.quote || job.approvedQuote ? null : (
          <EditableSection title={t("jobs.cost")} canEdit={false}>
            <Card>
              <View style={{ flexDirection: "row", justifyContent: "space-between", gap: space[3] }}>
                <AppText>{t("jobs.callOutFee")}</AppText>
                <AppText weight={600}>{formatFee(job.callOutFeeCents)}</AppText>
              </View>
              <AppText variant="xs" tone="textMuted">
                {t("jobs.costNote")}
              </AppText>
            </Card>
          </EditableSection>
        )}
      </CollapsibleSection>

      {finished ? null : (
        <ProposeTime job={job} other={t("panel.yourTrade", { trade })} open={proposing} onOpenChange={setProposing} onPropose={(when) => act((token) => jobsApi.proposeTime(job.id, when, token))} />
      )}

      {job.actions.includes("CANCEL") && !editing ? (
        // Keyed: a new handyman, or none any more, starts it afresh, with nothing half-chosen.
        <CancelJob key={job.handyman ? `held:${job.handyman.username}` : "open"} trade={trade} trades={t(PL[job.trade])} accepted={!!job.handyman} busy={cancelling} onCancel={(reason) => void cancelJob(reason)} />
      ) : null}

      {finished ? (
        <Button
          label={t("jobs.bookAgain")}
          variant="secondary"
          onPress={() => open({ pathname: "/book/[trade]", params: { trade: job.trade.toLowerCase(), again: job.id } })}
        />
      ) : null}

      {reportable ? <ReportEntry side="CUSTOMER" jobId={job.id} reported={job.reportOpen} /> : null}
      <View style={{ alignItems: "center" }}>
        <TextLink label={t("jobs.needHelp")} onPress={() => open({ pathname: "/help", params: { job: job.id } })} />
      </View>
    </>
  );
}

/**
 * A titled section (like Section). With `canEdit`, a small pencil sits at the right end of the title row, about
 * the size of the heading text, and opens just this field for editing.
 */
function EditableSection({ title, canEdit, onEdit, children }: { title: string; canEdit: boolean; onEdit?: () => void; children: ReactNode }) {
  const { t } = useT();
  return (
    <View style={{ gap: space[3] }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space[2] }}>
        <AppText variant="md" weight={600} accessibilityRole="header">
          {title}
        </AppText>
        {canEdit && onEdit ? (
          <EditPencil label={t("jobs.editField", { field: title.replace(/^The /, "the ").toLowerCase() })} onPress={onEdit} />
        ) : null}
      </View>
      {children}
    </View>
  );
}
