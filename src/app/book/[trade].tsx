import { useT } from "@/i18n";
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { BackHandler, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ApiError } from "@/api/ApiError";
import { authApi, type SavedAddress, type SgAddress } from "@/api/auth";
import { favouritesApi } from "@/api/favourites";
import { jobsApi, type CustomerJob, type JobOptions } from "@/api/jobs";
import { useSession, useSessionActions } from "@/auth/SessionProvider";
import { AppBar, AppText, Button, Card, Icon, Screen, TextField, TextLink, type IconName } from "@/components";
import { SheetInsets } from "@/components/SheetInsets";
import { SignedInOnly } from "@/features/account/SignedInOnly";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { StepHeader } from "@/features/auth/StepHeader";
import { PreferredChip } from "@/features/favourites/PreferredChip";
import { bookingDraft } from "@/features/booking/bookingDraft";
import { TRADES, type Trade } from "@/features/home/trades";
import { AddressPicker } from "@/features/jobs/AddressPicker";
import { BookingBar } from "@/features/jobs/BookingBar";
import { IssueTiles, isSomethingElse, pickedIssues, toggleIssue } from "@/features/jobs/IssueTiles";
import { bookingVisibleFrom, expiryLine, formatAddress, formatFee, photoCountText, visibleFromNote, whenLabel } from "@/features/jobs/jobFormat";
import { StepTransition } from "@/features/jobs/StepTransition";
import { WhenPicker, type WhenValue } from "@/features/jobs/WhenPicker";
import type { PickedPhoto } from "@/features/handyman/licenceFile";
import { BookingPhotos } from "@/features/photos/BookingPhotos";
import { UploadNotice } from "@/features/photos/UploadNotice";
import { usePhotoUpload, type UploadState } from "@/features/photos/usePhotoUpload";
import { radius, size, space, useTheme } from "@/theme";

const STEPS = ["problem", "when", "where", "review"] as const;
type Step = (typeof STEPS)[number];

/**
 * Post a job (wireframe A-Book), one question per screen: what's wrong → when → where → review and
 * confirm, with a progress bar in the App bar. The fixed fee is shown on the review step, before
 * the customer commits. Opened from a Home trade tile as /book/plumber, /book/electrician,
 * /book/locksmith. Photos are optional, chosen on the review step and sent once the job is posted.
 */
export default function BookScreen() {
  const { t } = useT();
  const { trade: tradeParam, again, favourite, from } = useLocalSearchParams<{ trade: string; again?: string; favourite?: string; from?: string }>();
  const trade = TRADES.find((t) => t.id.toLowerCase() === tradeParam?.toLowerCase());
  const session = useSession();

  return (
    <SheetInsets>
      {trade && session.status === "signedIn" ? (
        <BookFlow trade={trade} userId={session.user.publicId} againId={again} favouriteId={favourite} fromId={from} />
      ) : (
        <Screen keyboardInsets header={<AppBar title={trade ? t("book.requestTitle", { trade: trade.withArticle }) : t("book.bookJob")} action="close" fallbackHref="/" />} gap={space[6]}>
          {/* i18n-ok */}
          <SignedInOnly reason={trade ? `book ${ENGLISH_ARTICLE[trade.id]}` : "book a job"}>
            <Notice title={t("book.noServiceTitle")}>{t("book.noServiceBody")}</Notice>
          </SignedInOnly>
        </Screen>
      )}
    </SheetInsets>
  );
}

/** The same address among the saved ones (a job keeps its own copy, so match by what it says). */
function sameAddress(a: SgAddress, b: SgAddress) {
  return a.postalCode === b.postalCode && a.line1 === b.line1 && (a.floor ?? "") === (b.floor ?? "") && (a.unit ?? "") === (b.unit ?? "");
}

function BookFlow({ trade, userId, againId, favouriteId, fromId }: { trade: Trade; userId: string; againId?: string; favouriteId?: string; fromId?: string }) {
  const { t } = useT();
  const router = useRouter();
  const { getAccessToken } = useSessionActions();
  const [options, setOptions] = useState<JobOptions>();
  const [addresses, setAddresses] = useState<SavedAddress[]>();
  const [loadError, setLoadError] = useState<string>();

  const [step, setStep] = useState<Step>("problem");
  const [direction, setDirection] = useState<"forward" | "back">("forward");
  // The description is what gets posted; issue tiles write their sentence into it.
  const [description, setDescription] = useState("");
  const [somethingElse, setSomethingElse] = useState(false);
  // Scheduled by default (urgent costs more); the day defaults to the first bookable one once options load.
  const [when, setWhen] = useState<WhenValue>({ urgency: "SCHEDULED" });
  const [chosenAddressId, setChosenAddressId] = useState<string>();
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<string>();
  const [posted, setPosted] = useState<CustomerJob>();
  // Where the words came from, for the quiet line above the form: a saved draft, or an earlier job.
  const [prefilled, setPrefilled] = useState<"draft" | "again">();
  const [draftReady, setDraftReady] = useState(false);
  const [againAddress, setAgainAddress] = useState<SgAddress>();
  // Book again with a favourite: the handyman this booking asks for (removable), or a neutral note when they can't be asked.
  const [preferred, setPreferred] = useState<{ id: string; username: string }>();
  const [preferredGone, setPreferredGone] = useState<{ name?: string }>();
  const done = useRef(false);
  // Nothing is saved until the customer changes something: a copied job never overwrites the saved draft.
  const edited = useRef(false);
  // Chosen on the last step, and sent one by one once the job exists.
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const upload = usePhotoUpload(setPosted);
  // No leaving while photos are on their way: a later failure would go unreported.
  const sending = upload.state.status === "sending";
  useEffect(() => {
    if (!sending) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => true);
    return () => back.remove();
  }, [sending]);

  // Once, on opening: "Book again" copies the earlier job's problem and address; otherwise the saved draft comes back.
  useEffect(() => {
    let live = true;
    (async () => {
      if (favouriteId) {
        // Only the trade and the saved address carry over, never the description or the time. The list says who the favourite is and
        // whether they still do this trade; anything else (gone, off, can't be read) drops the chip without saying why.
        try {
          const token = getAccessToken();
          const [list, earlier] = await Promise.all([favouritesApi.list(token), fromId ? jobsApi.get(fromId, token).catch(() => undefined) : undefined]);
          const found = list?.find((f) => f.id === favouriteId);
          if (live && found && found.trades.includes(trade.id)) {
            setPreferred({ id: found.id, username: found.username });
            if (earlier && earlier.trade === trade.id) setAgainAddress(earlier.address);
          } else if (live) {
            setPreferredGone({ name: found?.username });
          }
        } catch {
          if (live) setPreferredGone({});
        }
      } else if (againId) {
        try {
          const token = getAccessToken();
          // The form's limit comes from the API: a copied job is cut to fit it.
          const [job, { descriptionMax }] = await Promise.all([jobsApi.get(againId, token), jobsApi.options(token)]);
          if (live && job.trade === trade.id && job.description.trim()) {
            setDescription(job.description.slice(0, descriptionMax));
            setAgainAddress(job.address);
            setPrefilled("again");
            return;
          }
        } catch {
          // The earlier job can't be read: an empty form is fine.
        }
      }
      const draft = await bookingDraft.load(userId, trade.id);
      if (live && draft) {
        setDescription(draft.description);
        setChosenAddressId(draft.addressId);
        setPrefilled("draft");
      }
    })().finally(() => live && setDraftReady(true));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on opening
  }, []);

  // A copied job's address: the saved one that matches (the default applies when none does).
  const copiedAddressId = againAddress && addresses ? addresses.find((a) => sameAddress(a, againAddress))?.id : undefined;
  const pickedAddressId = chosenAddressId ?? copiedAddressId;

  // Keep what's typed, so backing out or restarting the app doesn't lose it. Not the day, time or photos.
  useEffect(() => {
    if (!draftReady || !edited.current || posted || done.current) return;
    const timer = setTimeout(() => {
      if (done.current) return;
      if (description.trim()) void bookingDraft.save(userId, trade.id, { description, addressId: pickedAddressId });
      else void bookingDraft.clear(userId, trade.id);
    }, 400);
    return () => clearTimeout(timer);
  }, [description, pickedAddressId, draftReady, posted, userId, trade.id]);

  function startOver() {
    done.current = false;
    edited.current = true;
    setDescription("");
    setSomethingElse(false);
    setChosenAddressId(undefined);
    setAgainAddress(undefined);
    setPrefilled(undefined);
    void bookingDraft.clear(userId, trade.id);
  }

  // Reload on focus: coming back from "Add an address" shows the new one.
  useFocusEffect(
    useCallback(() => {
      let live = true;
      const token = getAccessToken();
      Promise.all([jobsApi.options(token), authApi.listAddresses(token)])
        .then(([o, a]) => {
          if (!live) return;
          setOptions(o);
          setAddresses(a);
          setLoadError(undefined);
        })
        .catch((e) => live && setLoadError(authErrorMessage(e)));
      return () => {
        live = false;
      };
    }, [getAccessToken]),
  );

  const index = STEPS.indexOf(step);
  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));
  const goTo = (next: Step) => {
    setDirection(STEPS.indexOf(next) > index ? "forward" : "back");
    setTried(false);
    setServerError(undefined);
    setStep(next);
  };

  // Each step remounts the screen (key), so it opens scrolled to the top and the progress bar animates.
  const frame = (children: ReactNode, footer?: ReactNode, withStep = true) => (
    <Screen keyboardInsets
      key={withStep ? step : "flow"}
      header={
        <AppBar
          title={t("book.requestTitle", { trade: trade.withArticle })}
          action={sending ? "none" : withStep && index > 0 ? "back" : "close"}
          onBack={withStep && index > 0 ? () => goTo(STEPS[index - 1]) : close}
          step={withStep ? { current: index + 1, total: STEPS.length } : undefined}
        />
      }
      gap={space[6]}
      edges={footer ? ["left", "right"] : undefined}
      footer={footer}
      footerFlush
    >
      <Stack.Screen options={{ gestureEnabled: !sending }} />
      {children}
    </Screen>
  );

  if (posted) {
    return frame(
      <Posted
        job={posted}
        trade={trade}
        upload={upload.state}
        onRetryPhotos={() => void upload.retry()}
        onView={() => router.replace({ pathname: "/job/[id]", params: { id: posted.id } })}
        onHome={() => router.replace("/")}
      />,
      undefined,
      false,
    );
  }
  if (loadError) return frame(<Notice title={t("book.cantLoadForm")}>{loadError}</Notice>, undefined, false);
  if (!options || !addresses || !draftReady) return frame(<AppText tone="textMuted">{t("common.loading")}</AppText>, undefined, false);

  const tradeLower = trade.name.toLowerCase();
  const min = options.descriptionMin;
  const max = options.descriptionMax;
  const posting = description.trim();
  const whenValue: WhenValue = when.urgency === "SCHEDULED" && !when.date ? { ...when, date: options.dates[0]?.date } : when;
  // A far-off day is held back from handymen: say so, only when the server told us how far ahead it opens.
  const hiddenNote = whenValue.urgency === "SCHEDULED" ? visibleFromNote(bookingVisibleFrom(whenValue.date, options.openDaysBefore)) : undefined;
  // The chosen address, or the default one until the customer picks.
  const addressId = addresses.some((a) => a.id === pickedAddressId) ? pickedAddressId : (addresses.find((a) => a.isDefault)?.id ?? addresses[0]?.id);
  const address = addresses.find((a) => a.id === addressId);

  const problemError = posting.length < min ? t("book.problemError", { min }) : undefined;
  const whenError =
    whenValue.urgency === "SCHEDULED" && !whenValue.date ? t("jobs.pickDay") : whenValue.urgency === "SCHEDULED" && !whenValue.timeSlot ? t("jobs.pickTime") : undefined;
  const whereError = !addressId ? t("book.whereError") : undefined;
  const stepError = step === "problem" ? problemError : step === "when" ? whenError : step === "where" ? whereError : undefined;

  function next() {
    setTried(true);
    if (stepError) return;
    goTo(STEPS[index + 1]);
  }

  async function submit() {
    // Every step was checked on the way here; a step that's no longer valid sends the customer back to it.
    if (problemError) return goTo("problem");
    if (whenError) return goTo("when");
    if (whereError || !addressId) return goTo("where");
    setBusy(true);
    setServerError(undefined);
    try {
      const job = await jobsApi.post(
        {
          trade: trade.id,
          description: posting,
          urgency: whenValue.urgency,
          ...(whenValue.urgency === "SCHEDULED" ? { scheduledDate: whenValue.date, timeSlot: whenValue.timeSlot } : {}),
          addressId,
          ...(preferred ? { preferredHandymanId: preferred.id } : {}),
        },
        getAccessToken(),
      );
      done.current = true;
      void bookingDraft.clear(userId, trade.id);
      setPosted(job);
      void upload.send(job.id, photos, 0);
    } catch (e) {
      const field = e instanceof ApiError ? e.fieldName : undefined;
      if (field === "scheduledDate" || field === "timeSlot") {
        // The window closed while they were filling in: back to When to pick another.
        setWhen({ ...whenValue, timeSlot: undefined });
        goTo("when");
        setTried(true);
      } else if (preferred && e instanceof ApiError && (e.code === "trade_mismatch" || (e.httpStatus === 404 && (await favouriteGone(preferred.id, trade.id))))) {
        // The favourite doesn't do this trade or is gone (a 404 is checked against the list first: it may be about something else, such as the address). Nothing was booked: drop the chip, say nothing about why, and let them go on.
        setPreferred(undefined);
        setPreferredGone({ name: preferred.username });
      } else {
        setServerError(authErrorMessage(e));
      }
    } finally {
      setBusy(false);
    }
  }

  /** After a 404 on posting: is the favourite really gone (or off, or another trade)? A failed check says not gone, so the real error shows. */
  async function favouriteGone(id: string, tradeId: Trade["id"]): Promise<boolean> {
    try {
      const list = await favouritesApi.list(getAccessToken());
      const found = list?.find((f) => f.id === id);
      return !found || !found.trades.includes(tradeId);
    } catch {
      return false;
    }
  }

  const continueBar = <ContinueBar label={t("book.continue")} onPress={next} />;
  const error = tried ? stepError : undefined;

  switch (step) {
    case "problem":
      return frame(
        <StepTransition key="problem" direction={direction}>
          <TradeHeader trade={trade} title={t("book.whatsWrong")}>
            {t("book.tapWhatFits", { line: t(LICENCE_KEY[trade.id]) })}
          </TradeHeader>
          {preferred ? <PreferredChip name={preferred.username} onRemove={() => setPreferred(undefined)} /> : null}
          {preferredGone ? (
            <Notice tone="info">{preferredGone.name ? t("favs.gone", { name: preferredGone.name }) : t("favs.goneNoName")}</Notice>
          ) : null}
          {prefilled ? (
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space[3] }}>
              <AppText variant="xs" tone="textMuted" style={{ flex: 1 }}>
                {prefilled === "draft" ? t("book.draftRestored") : t("book.copied")}
              </AppText>
              <TextLink label={t("book.startOver")} variant="sm" onPress={startOver} />
            </View>
          ) : null}
          <IssueTiles
            trade={trade}
            picked={pickedIssues(description, somethingElse)}
            onToggle={(label) =>
              isSomethingElse(label) ? setSomethingElse((v) => !v) : (edited.current = true, setDescription((d) => toggleIssue(d, label).slice(0, max)))
            }
          />
          <TextField
            label={t("book.describe")}
            placeholder={t(`book.ph.${trade.id}` as const)}
            value={description}
            onChangeText={(t) => {
              edited.current = true;
              setDescription(t.slice(0, max));
            }}
            multiline
            rows={2}
            maxLength={max}
            error={error}
            helper={t("book.describeHelper", { length: String(description.length), max: String(max) })}
          />
        </StepTransition>,
        continueBar,
      );

    case "when":
      return frame(
        <StepTransition key="when" direction={direction}>
          <StepHeader icon="calendar" title={t("book.whenTitle", { trade: trade.withArticle })}>
            {t("book.whenBody")}
          </StepHeader>
          <WhenPicker options={options} value={whenValue} tradeName={tradeLower} error={error} onChange={setWhen} />
        </StepTransition>,
        continueBar,
      );

    case "where":
      return frame(
        <StepTransition key="where" direction={direction}>
          <StepHeader icon="pin" title={t("book.whereTitle")}>
            {t("book.whereBody", { trade: tradeLower })}
          </StepHeader>
          <AddressPicker addresses={addresses} selectedId={addressId} onSelect={(id) => {
              edited.current = true;
              setChosenAddressId(id);
            }} />
          {error ? (
            <AppText variant="xs" tone="danger" accessibilityLiveRegion="polite">
              {error}
            </AppText>
          ) : null}
          <PrivacyNote>{t("book.privacyShare")}</PrivacyNote>
        </StepTransition>,
        continueBar,
      );

    case "review":
      return frame(
        <StepTransition key="review" direction={direction}>
          <StepHeader icon="checkCircle" title={t("book.checkTitle")}>
            {t("book.checkBody", { trade: trade.withArticle })}
          </StepHeader>
          {preferred ? <PreferredChip name={preferred.username} onRemove={() => setPreferred(undefined)} /> : null}
          {preferredGone ? (
            <Notice tone="info">{preferredGone.name ? t("favs.gone", { name: preferredGone.name }) : t("favs.goneNoName")}</Notice>
          ) : null}
          <Card style={{ gap: 0, paddingVertical: space[1] }}>
            <ReviewRow icon={trade.icon} label={t("book.reviewProblem")} value={posting} onChange={() => goTo("problem")} />
            <ReviewRow
              icon="calendar"
              label={t("book.reviewWhen")}
              value={whenLabel({ urgency: whenValue.urgency, scheduledDate: whenValue.date ?? null, timeSlot: whenValue.timeSlot ?? null })}
              onChange={() => goTo("when")}
            />
            <ReviewRow icon="pin" label={t("book.reviewWhere")} value={address ? formatAddress(address) : ""} onChange={() => goTo("where")} last />
          </Card>
          {hiddenNote ? <Notice tone="info">{hiddenNote}</Notice> : null}
          {options.maxPhotos ? <BookingPhotos photos={photos} onChange={setPhotos} max={options.maxPhotos} maxBytes={options.photoMaxBytes} disabled={busy} /> : null}
          <PrivacyNote>{t("book.privacyAddress")}</PrivacyNote>
          {serverError ? <Notice title={t("book.cantPost")}>{serverError}</Notice> : null}
        </StepTransition>,
        <BookingBar feeCents={options.callOutFeeCents} tradeName={tradeLower} label={t("book.find", { trade: trade.withArticle })} onPress={submit} loading={busy} />,
      );
  }
}

/** Step 1's header: the trade's coloured icon chip beside the question, and one line under it. */
function TradeHeader({ trade, title, children }: { trade: Trade; title: string; children: string }) {
  const { color } = useTheme();
  return (
    <View style={{ gap: space[2] }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space[3] }}>
        <View
          style={{
            width: size.tapTarget,
            height: size.tapTarget,
            borderRadius: radius.md,
            backgroundColor: color[trade.chip],
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name={trade.icon} color={color[trade.glyph]} />
        </View>
        <AppText variant="2xl" accessibilityRole="header" style={{ flex: 1 }}>
          {title}
        </AppText>
      </View>
      <AppText tone="textMuted">{children}</AppText>
    </View>
  );
}

const PL_KEY = { PLUMBER: "trade.pl.PLUMBER", ELECTRICIAN: "trade.pl.ELECTRICIAN", LOCKSMITH: "trade.pl.LOCKSMITH" } as const;
const LICENCE_KEY = { PLUMBER: "book.licenceLine.PLUMBER", ELECTRICIAN: "book.licenceLine.ELECTRICIAN", LOCKSMITH: "book.licenceLine.LOCKSMITH" } as const;
/** The login reason is an English allowlist string, so it can't follow the language. */
const ENGLISH_ARTICLE: Record<Trade["id"], string> = { PLUMBER: "a plumber", ELECTRICIAN: "an electrician", LOCKSMITH: "a locksmith" }; // i18n-ok

/** A review line: icon, label over value, and "Change" (jumps back to that step). */
function ReviewRow({ icon, label, value, onChange, last = false }: { icon: IconName; label: string; value: string; onChange: () => void; last?: boolean }) {
  const { t } = useT();
  const { color } = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "flex-start",
        gap: space[3],
        paddingVertical: space[3],
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: color.border,
      }}
    >
      <View style={{ paddingTop: space[1] / 2 }}>
        <Icon name={icon} size={size.iconMd} color={color.textMuted} />
      </View>
      <View style={{ flex: 1, gap: space[1] }}>
        <AppText variant="xs" tone="textMuted">
          {label}
        </AppText>
        <AppText weight={600}>{value}</AppText>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={t("book.changeField", { field: label.toLowerCase() })} onPress={onChange} hitSlop={space[3]}>
        <AppText variant="sm" weight={600} tone="link">
          {t("common.change")}
        </AppText>
      </Pressable>
    </View>
  );
}

/** The pinned bottom bar on steps 1–3: one full-width primary button. */
function ContinueBar({ label, onPress }: { label: string; onPress: () => void }) {
  const { color } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        backgroundColor: color.surface,
        borderTopWidth: 1,
        borderTopColor: color.border,
        paddingHorizontal: space[5],
        paddingTop: space[3],
        paddingBottom: Math.max(insets.bottom, space[4]),
      }}
    >
      <Button label={label} onPress={onPress} />
    </View>
  );
}

/** A small muted line with a padlock, for privacy reassurances. */
function PrivacyNote({ children }: { children: string }) {
  const { color } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: space[2] }}>
      <Icon name="lock" size={size.iconSm} color={color.textMuted} />
      <AppText variant="xs" tone="textMuted" style={{ flex: 1 }}>
        {children}
      </AppText>
    </View>
  );
}

/** After posting: what happens next, and the job's summary. */
function Posted({ job, trade, upload, onRetryPhotos, onView, onHome }: { job: CustomerJob; trade: Trade; upload: UploadState; onRetryPhotos: () => void; onView: () => void; onHome: () => void }) {
  const { t } = useT();
  // Leaving now could lose the photos still to be sent.
  const sending = upload.status === "sending";
  return (
    <>
      <StepHeader icon="checkCircle" title={t("book.postedTitle")}>
        {job.urgency === "URGENT"
          ? t("book.postedUrgent", { trade: t(PL_KEY[trade.id]).toLowerCase() })
          : t("book.postedScheduled", { trade: t(PL_KEY[trade.id]).toLowerCase(), when: whenLabel(job).replace(/^(Today|Tomorrow)/, (w) => w.toLowerCase()) })}
      </StepHeader>
      {job.expiresDt ? <AppText tone="textMuted">{expiryLine(job.expiresDt)}</AppText> : null}
      {visibleFromNote(job.visibleToHandymenFrom) ? <Notice tone="info">{visibleFromNote(job.visibleToHandymenFrom)}</Notice> : null}
      <Card>
        <SummaryRow label={t("book.summaryWhen")} value={whenLabel(job)} />
        <SummaryRow label={t("book.reviewWhere")} value={formatAddress(job.address)} />
        <SummaryRow label={t("book.summaryFee")} value={formatFee(job.callOutFeeCents)} />
      </Card>
      <UploadNotice state={upload} onRetry={onRetryPhotos} />
      {upload.status === "done" ? <Notice tone="success">{t("book.photosAdded", { photos: photoCountText(upload.added) })}</Notice> : null}
      <Notice tone="info" title={t("book.nextTitle")}>
        {t("book.nextBody", { trade: trade.name.toLowerCase() })}
      </Notice>
      <View style={{ gap: space[3] }}>
        <Button label={t("book.viewJob")} onPress={onView} disabled={sending} />
        <Button label={t("book.backHome")} variant="secondary" onPress={onHome} disabled={sending} />
      </View>
    </>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: space[3] }}>
      <AppText tone="textMuted">{label}</AppText>
      <AppText weight={600} style={{ flexShrink: 1, textAlign: "right" }}>
        {value}
      </AppText>
    </View>
  );
}
