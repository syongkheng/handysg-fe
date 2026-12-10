import { useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View, type ScrollViewInstance } from "react-native";
import { ApiError } from "@/api/ApiError";
import { messagesApi, MESSAGE_MAX, type Message } from "@/api/messages";
import { offersApi } from "@/api/offers";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppBar, AppText, BottomBar, Button, Screen, TextField } from "@/components";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { formatWhen, type JobSide } from "@/features/jobs/jobFormat.en";
import { StaleNote } from "@/features/jobs/StaleNote";
import { useLiveData } from "@/features/jobs/useLiveData";
import { visibleText } from "@/features/jobs/visibleText";
import { useOpenedFrom } from "@/features/notify/useOpenedFrom";
import { useTheme, radius, size, space } from "@/theme";
import { QUICK_REPLIES, withReply } from "./quickReplies";
import { mergePage, withSent, type Thread } from "./thread";

/** While messages can be sent; and once closed, in case the job is picked up again. */
export const CHAT_POLL_MS = 5_000;
export const CHAT_CLOSED_POLL_MS = 20_000;

/** The page's outer frame, also used while it can't show the chat (signed out, not approved). */
export function ChatFrame({
  side,
  jobId,
  children,
  footer,
  scrollRef,
  onContentSizeChange,
}: {
  side: JobSide;
  jobId: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  scrollRef?: React.Ref<ScrollViewInstance>;
  onContentSizeChange?: () => void;
}) {
  const mine = side === "HANDYMAN";
  const from = useOpenedFrom("Job", { pathname: mine ? "/work/[id]" : "/job/[id]", params: { id: jobId } });
  return (
    // Around the header too, so the keyboard's height is measured from the top of the screen.
    <KeyboardAvoidingView behavior="padding" enabled={Platform.OS !== "web"} style={{ flex: 1 }}>
      <Screen
        scrollRef={scrollRef}
        onContentSizeChange={onContentSizeChange}
        header={<AppBar title="Messages" {...from} />}
        edges={footer ? ["left", "right"] : undefined}
        footer={footer}
        footerFlush
        gap={space[3]}
      >
        {children}
      </Screen>
    </KeyboardAvoidingView>
  );
}

/** One job's messages between the customer and the handyman. Mount it keyed by job (and offer). */
export function Chat({ side, jobId, offerId }: { side: JobSide; jobId: string; /** The customer's chat with one offeror, before anyone is chosen. */ offerId?: string }) {
  const { getAccessToken } = useSessionActions();
  const router = useRouter();
  const other = side === "HANDYMAN" ? "customer" : "handyman";
  const held = useRef<Thread | undefined>(undefined);
  /** Something new to show: go to the end once it has been laid out. */
  const follow = useRef(true);
  const scroll = useRef<ScrollViewInstance>(null);
  const [sent, setSent] = useState<Message[]>([]);

  const load = useCallback(
    async (signal: AbortSignal) => {
      const after = held.current?.messages.at(-1)?.id;
      const page = offerId ? await offersApi.messages(jobId, offerId, after, getAccessToken(), signal) : await messagesApi.list(side, jobId, after, getAccessToken(), signal);
      // A different thread (the job reopened or changed hands): what was sent belongs to the old one.
      if (page.replace && (after || !page.canSend)) setSent([]);
      const next = mergePage(held.current, page);
      if (page.messages.length) follow.current = true;
      held.current = next;
      return next;
    },
    [side, jobId, offerId, getAccessToken],
  );
  const { state, refresh, reload } = useLiveData(load, (t) => (t.canSend ? CHAT_POLL_MS : CHAT_CLOSED_POLL_MS), { signals: jobId });

  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();
  const inFlight = useRef(false);

  async function send() {
    const body = draft.trim();
    if (!visibleText(body) || inFlight.current) return;
    inFlight.current = true;
    setSending(true);
    setError(undefined);
    try {
      const message = offerId ? await offersApi.send(jobId, offerId, body, getAccessToken()) : await messagesApi.send(side, jobId, body, getAccessToken());
      follow.current = true;
      setSent((was) => [...was, message]);
      setDraft("");
      void refresh();
    } catch (e) {
      // The draft stays, to send again.
      if (e instanceof ApiError && e.code === "chat_closed") {
        setError("This chat has closed, so your message wasn’t sent.");
        void refresh();
      } else if (e instanceof ApiError && e.code === "too_many_requests") {
        setError("You’ve sent a lot of messages. Please try again a little later.");
      } else {
        setError(authErrorMessage(e));
      }
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  }

  const toEnd = () => {
    if (!follow.current) return;
    follow.current = false;
    scroll.current?.scrollToEnd({ animated: false });
  };
  const frame = (content: React.ReactNode, footer?: React.ReactNode) => (
    <ChatFrame side={side} jobId={jobId} scrollRef={scroll} onContentSizeChange={toEnd} footer={footer}>
      {content}
    </ChatFrame>
  );

  // A message notice from before anyone was chosen points at the job chat, which has nothing: the offers are on the job page.
  const seeOffers = side === "CUSTOMER" && !offerId;
  const offersNote = (
    <>
      <Notice tone="info" title="No messages here">
        If a handyman offered on your job, their messages are with their offer on the job page.
      </Notice>
      <Button label="See your offers" onPress={() => router.replace({ pathname: "/job/[id]", params: { id: jobId, to: "offers" } })} />
    </>
  );

  if (state.status === "loading") return frame(<AppText tone="textMuted">Loading your messages…</AppText>);
  if (state.status === "error") {
    const status = state.error instanceof ApiError ? state.error.httpStatus : 0;
    return frame(
      seeOffers && status === 404 ? (
        offersNote
      ) : status === 404 || status === 400 || status === 403 ? (
        <Notice tone="info" title="Messages not available">
          {status === 403 ? authErrorMessage(state.error) : "You can no longer see the messages for this job."}
        </Notice>
      ) : (
        <>
          <Notice title="Couldn’t load your messages">{authErrorMessage(state.error)}</Notice>
          <Button
            label="Try again"
            variant="secondary"
            onPress={() => {
              held.current = undefined;
              reload();
            }}
          />
        </>
      ),
    );
  }

  const { canSend } = state.data;
  const messages = withSent(state.data, sent);
  if (seeOffers && !canSend && state.data.messages.length === 0 && sent.length === 0) return frame(offersNote);
  const closed = error ? <Notice title="Message not sent">{error}</Notice> : null;

  return frame(
    <>
      <AppText variant="xs" tone="textMuted">{offerId ? "About your job, between you and a handyman who offered. You haven’t chosen anyone yet." : `About this job, between you and the ${other}.`}</AppText>
      {state.stale ? <StaleNote onRetry={refresh} /> : null}
      {messages.length === 0 ? (
        <AppText tone="textMuted">{canSend ? "No messages yet. Say hello, or sort out the details of the visit." : "There are no messages for this job."}</AppText>
      ) : (
        messages.map((message) => <Bubble key={message.id} message={message} from={message.mine ? "You" : other === "customer" ? "Customer" : "Handyman"} />)
      )}
      {canSend ? null : (
        <>
          <Notice tone="info" title="This chat is closed">
            {messages.length ? "You can still read it, but no more messages can be sent." : "No messages can be sent on this job now."}
          </Notice>
          {closed}
        </>
      )}
    </>,
    canSend ? (
      <BottomBar>
        {closed}
        <QuickReplies replies={QUICK_REPLIES[side]} disabled={sending} onPick={(reply) => setDraft((d) => withReply(d, reply))} />
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: space[2] }}>
          <View style={{ flex: 1 }}>
            <TextField
              label="Message"
              value={draft}
              onChangeText={(t) => {
                setDraft(t.slice(0, MESSAGE_MAX));
                setError(undefined);
              }}
              multiline
              rows={1}
              maxRows={3}
              maxLength={MESSAGE_MAX}
              editable={!sending}
            />
          </View>
          <Button label="Send" height="compact" onPress={() => void send()} loading={sending} disabled={!visibleText(draft)} />
        </View>
        <AppText variant="xs" tone="textMuted">
          {draft.length > MESSAGE_MAX - 100 ? `${draft.length}/${MESSAGE_MAX}` : "Please leave out phone numbers and addresses. We try to hide them."}
        </AppText>
      </BottomBar>
    ) : undefined,
  );
}

/**
 * A row of short replies above the box, scrolling sideways. A tap adds the words to the draft (it
 * never sends), and the keyboard stays up: the row handles its own taps.
 */
function QuickReplies({ replies, disabled, onPick }: { replies: readonly string[]; disabled: boolean; onPick: (reply: string) => void }) {
  const { color } = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="always"
      accessibilityLabel="Quick replies"
      // The bar's side padding is the page's: the row runs to the screen's edges.
      style={{ marginHorizontal: -space[5], flexGrow: 0 }}
      contentContainerStyle={{ paddingHorizontal: space[5], gap: space[2] }}
    >
      {replies.map((reply) => (
        <Pressable
          key={reply}
          accessibilityRole="button"
          accessibilityLabel={`Add “${reply}” to your message`}
          disabled={disabled}
          onPress={() => onPick(reply)}
          style={({ pressed }) => ({
            minHeight: size.tapTarget,
            paddingHorizontal: space[4],
            justifyContent: "center",
            borderRadius: radius.full,
            borderWidth: 1,
            borderColor: color.border,
            backgroundColor: pressed ? color.surfaceMuted : color.surface,
            opacity: disabled ? 0.6 : 1,
          })}
        >
          <AppText variant="sm" numberOfLines={1}>
            {reply}
          </AppText>
        </Pressable>
      ))}
    </ScrollView>
  );
}

/** One message: mine on the right in primary-subtle, theirs on the left outlined. */
function Bubble({ message, from }: { message: Message; from: string }) {
  const { color } = useTheme();
  const when = formatWhen(message.at);
  return (
    <View
      accessible
      accessibilityLabel={`${from}, ${when}: ${message.body}`}
      style={{ alignSelf: message.mine ? "flex-end" : "flex-start", alignItems: message.mine ? "flex-end" : "flex-start", maxWidth: "85%", gap: space[1] }}
    >
      <View
        style={{
          // Without it, a long unbroken word widens the bubble past the screen on the web.
          maxWidth: "100%",
          paddingVertical: space[2],
          paddingHorizontal: space[3],
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: message.mine ? color.primarySubtle : color.border,
          backgroundColor: message.mine ? color.primarySubtle : color.surface,
        }}
      >
        <AppText>{message.body}</AppText>
      </View>
      <AppText variant="xs" tone="textMuted">
        {`${from} · ${when}`}
      </AppText>
    </View>
  );
}
