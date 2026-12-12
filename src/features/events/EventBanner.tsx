import { usePathname, useRouter } from "expo-router";
import { useEffect, useReducer, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  PanResponder,
  Platform,
  Pressable,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSession } from "@/auth/SessionProvider";
import { AppText, Icon } from "@/components";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useT } from "@/i18n";
import { radius, size, space, useTheme } from "@/theme";
import { bannerFor, membershipBanner, MEMBERSHIP_PATH, OFFER_CHAT_PATH, SUPPORT_PATH, supportBanner } from "./bannerCopy";
import {
  BANNER_MIN_SHOW_MS,
  BANNER_SHOW_MS,
  bannersReducer,
  bannerTitle,
  initialBanners,
  type Banner,
} from "./bannerQueue";
import { LICENCE_PATH, workParams } from "@/features/notify/wording";
import { useEventSignals } from "./EventsContext";
import { isJobSignal, isLicenceSignal, isMembershipSignal, isSupportSignal } from "./eventStream";

/** How far above the screen the banner rests while it's away, and how long it takes to come or go. */
const OFFSCREEN = -240;
const SLIDE_MS = 200;
/** A swipe up of at least this far dismisses it. */
const SWIPE_UP = 24;
/** A drag that is mostly upward takes the touch from the buttons. */
export const claimsSwipe = ({ dx, dy }: { dx: number; dy: number }): boolean =>
  dy < -8 && Math.abs(dy) > Math.abs(dx);
export const dismissesBanner = ({ dy }: { dy: number }): boolean =>
  dy <= -SWIPE_UP;

/** Is the person already looking at this job's page, chat or report? Then there is nothing to tell. */
export const isViewingJob = (pathname: string, jobId: string): boolean =>
  ["/job/", "/work/"].some(
    (p) => pathname === `${p}${jobId}` || pathname.startsWith(`${p}${jobId}/`),
  );

/**
 * The floating banner at the top of the app for something new while it's open: a message, or a step
 * on a job. Rendered once at the root. One at a time (a repeat for the same job collapses into it,
 * "3 new messages"), about 5 seconds, then it slides away (no motion under reduced motion). Tap
 * opens the right page for the reader's side; the close button or a swipe up dismisses it. Never
 * shown for your own action, while you're looking at that job, or for anything but a fresh signal.
 * It never carries content: see bannerFor.
 */
export function EventBanner() {
  const session = useSession();
  const userId = session.status === "signedIn" ? session.user.publicId : undefined;
  // A banner belongs to the person who was signed in when it came: sign-out or another account starts over (state, timers, and the one sliding away).
  return userId ? <SignedInBanner key={userId} /> : null;
}

function SignedInBanner() {
  const { t } = useT();
  const { color } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const pathname = usePathname();
  const reduced = useReducedMotion();
  const [state, dispatch] = useReducer(bannersReducer, initialBanners);
  const [slide] = useState(() => new Animated.Value(1));
  const onScreen = useRef(false);
  const here = useRef(pathname);
  useEffect(() => {
    here.current = pathname;
  }, [pathname]);

  useEventSignals((signal) => {
    // Signals only go to the other side; this is the safety net for an action that was my own.
    if (isJobSignal(signal) && signal.by === signal.side) return;
    // Membership has no job and no trade: its banner says only that a level changed, keyed by the side.
    if (isMembershipSignal(signal)) {
      const content = membershipBanner(signal);
      if (!content || here.current === MEMBERSHIP_PATH) return;
      dispatch({ type: "offer", jobId: `membership:${signal.role}`, kind: signal.kind, content, now: Date.now() });
      return;
    }
    // Support has no job and no trade: its banner is keyed by the request and hidden while that request is open.
    if (isSupportSignal(signal)) {
      const content = supportBanner(signal);
      if (!content || here.current === `/support/${signal.requestId}`) return;
      dispatch({ type: "offer", jobId: `support:${signal.requestId}`, kind: signal.kind, content, now: Date.now() });
      return;
    }
    const content = bannerFor(signal);
    // A licence has no job: its banner is keyed by the trade, and hidden while the applications are open.
    const key = isLicenceSignal(signal) ? `licence:${signal.trade}` : signal.jobId;
    if (!content || (isLicenceSignal(signal) ? here.current === LICENCE_PATH : isViewingJob(here.current, key))) return;
    dispatch({
      type: "offer",
      jobId: key,
      kind: signal.kind,
      content,
      now: Date.now(),
    });
  });

  // Opening the job it's about clears it.
  const { current, pending } = state;
  useEffect(() => {
    if (current && isViewingJob(pathname, current.jobId))
      dispatch({ type: "dismiss", now: Date.now() });
  }, [pathname, current]);

  // Goes by itself; each new thing for it starts the time over.
  useEffect(() => {
    if (!current) return;
    const timer = setTimeout(
      () => dispatch({ type: "dismiss", now: Date.now() }),
      BANNER_SHOW_MS,
    );
    return () => clearTimeout(timer);
  }, [current]);
  // One waiting behind a banner that has only just appeared: its turn once that one has had its moment.
  useEffect(() => {
    if (!current || !pending) return;
    const timer = setTimeout(
      () => dispatch({ type: "promote", now: Date.now() }),
      Math.max(BANNER_MIN_SHOW_MS - (Date.now() - current.shownAt), 0),
    );
    return () => clearTimeout(timer);
  }, [current, pending]);

  // What's on screen follows the state: the current banner, or the last one while it slides away.
  const [last, setLast] = useState<Banner>();
  const [exited, setExited] = useState<number>();
  if (current && current !== last) setLast(current);
  const view =
    current ?? (!reduced && last && last.key !== exited ? last : undefined);
  useEffect(() => {
    if (current) {
      slide.stopAnimation();
      if (!onScreen.current && !reduced) {
        slide.setValue(1);
        Animated.timing(slide, {
          toValue: 0,
          duration: SLIDE_MS,
          useNativeDriver: Platform.OS !== "web",
        }).start();
      } else {
        slide.setValue(0);
      }
      onScreen.current = true;
      return;
    }
    onScreen.current = false;
    if (reduced || !last) return;
    const leaving = last.key;
    Animated.timing(slide, {
      toValue: 1,
      duration: SLIDE_MS,
      useNativeDriver: Platform.OS !== "web",
    }).start(({ finished }) => {
      if (finished) setExited(leaving);
    });
    // `last` only matters when the banner goes: not when a new one replaces it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, reduced, slide]);

  // Read out: Android by the live region below; iOS has to be told.
  const announced = current
    ? `${bannerTitle(current)}${current.content.subtitle ? `. ${current.content.subtitle}` : ""}`
    : undefined;
  const key = current?.key;
  useEffect(() => {
    if (announced && Platform.OS === "ios")
      AccessibilityInfo.announceForAccessibility(announced);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const [pan] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => claimsSwipe(g),
      onPanResponderRelease: (_e, g) => {
        if (dismissesBanner(g)) dispatch({ type: "dismiss", now: Date.now() });
      },
    }),
  );

  if (!view) return null;
  const warn = view.content.needsYou;
  const accent = warn ? color.warning : color.primary;
  const ink = warn ? color.warningText : color.link;
  const label = `${bannerTitle(view)}${view.content.subtitle ? `. ${view.content.subtitle}` : ""}`;

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 1000,
        elevation: 1000,
        paddingTop: insets.top + space[2],
        paddingLeft: insets.left + space[3],
        paddingRight: insets.right + space[3],
      }}
      testID="event-banner-frame"
    >
      <Animated.View
        {...pan.panHandlers}
        accessibilityLiveRegion="polite"
        testID="event-banner"
        style={{
          transform: [
            {
              translateY: slide.interpolate({
                inputRange: [0, 1],
                outputRange: [0, OFFSCREEN],
              }),
            },
          ],
          flexDirection: "row",
          alignItems: "center",
          backgroundColor: warn ? color.warningSubtle : color.nowPanel,
          borderWidth: 1,
          borderColor: color.border,
          borderTopWidth: 2,
          borderTopColor: accent,
          borderRadius: radius.lg,
          overflow: "hidden",
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("notify.banner.opens", { label })}
          onPress={() => {
            dispatch({ type: "dismiss", now: Date.now() });
            if (view.content.path === LICENCE_PATH) router.push(LICENCE_PATH);
            else if (view.content.path === MEMBERSHIP_PATH) router.push({ pathname: MEMBERSHIP_PATH });
            else if (view.content.path === SUPPORT_PATH) router.push({ pathname: SUPPORT_PATH, params: { id: view.content.params?.id ?? "" } });
            else if (view.content.path === "/work") router.push({ pathname: "/work", params: workParams(view.kind) });
            else if (view.content.path === OFFER_CHAT_PATH) router.push({ pathname: OFFER_CHAT_PATH, params: { id: view.jobId, offerId: view.content.params?.offerId ?? "" } });
            else router.push({ pathname: view.content.path, params: { id: view.jobId, ...view.content.params } });
          }}
          style={({ pressed }) => ({
            flex: 1,
            minHeight: size.row,
            flexDirection: "row",
            alignItems: "center",
            gap: space[3],
            paddingVertical: space[2],
            paddingLeft: space[4],
            backgroundColor: pressed ? color.surfaceMuted : undefined,
          })}
        >
          <Icon name={view.content.icon} size={size.iconMd} color={ink} />
          <View style={{ flex: 1 }}>
            <AppText weight={700} numberOfLines={1} style={{ color: ink }}>
              {bannerTitle(view)}
            </AppText>
            {view.content.subtitle ? (
              <AppText variant="sm" tone="textMuted" numberOfLines={1}>
                {view.content.subtitle}
              </AppText>
            ) : null}
          </View>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("notify.banner.dismiss")}
          onPress={() => dispatch({ type: "dismiss", now: Date.now() })}
          style={({ pressed }) => ({
            width: size.tapTarget,
            height: size.tapTarget,
            alignItems: "center",
            justifyContent: "center",
            marginRight: space[1],
            borderRadius: radius.full,
            backgroundColor: pressed ? color.surfaceMuted : undefined,
          })}
        >
          <Icon name="close" size={size.iconMd} color={color.textMuted} />
        </Pressable>
      </Animated.View>
    </View>
  );
}
