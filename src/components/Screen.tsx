import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, View, type ScrollViewInstance } from "react-native";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";
import { space, useTheme } from "@/theme";

type Refresher = () => unknown;
const RefreshContext = createContext<((refresh: Refresher) => () => void) | null>(null);

/**
 * Lets a list inside a Screen join its pull-to-refresh: the Screen asks every registered list to
 * refresh and shows the spinner until they are all done. `refresh` should be stable (useCallback).
 */
export function useRegisterRefresh(refresh: Refresher) {
  const register = useContext(RefreshContext);
  useEffect(() => register?.(refresh), [register, refresh]);
}

/** For a page that owns its list's hook: `<Screen {...usePullRefresh(jobs.refresh)}>`. */
export function usePullRefresh(refresh: Refresher) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  }, [refresh]);
  return { refreshing, onRefresh };
}

export interface ScreenProps {
  children: ReactNode;
  /** Wrap the content in a ScrollView (default). Turn off for screens that manage their own lists. */
  scroll?: boolean;
  /**
   * Safe-area edges to pad. With a `header`, "top" is ignored because the header clears the notch.
   */
  edges?: Edge[];
  /** A top bar (usually <AppBar />) drawn above the content. It clears the notch itself, so "top" is dropped from `edges`. */
  header?: ReactNode;
  /** Pinned below the content, outside the scroll area, so it always sits at the bottom (e.g. the app version on Profile). */
  footer?: ReactNode;
  /** Draw the footer edge to edge, without the side padding (a bottom action bar with its own background and border). */
  footerFlush?: boolean;
  /** Pages with a field low down: keeps it scrollable clear of the keyboard, on iOS and Android. */
  keyboardInsets?: boolean;
  /** The ScrollView, for a page that has to bring something it just revealed into view. */
  scrollRef?: Ref<ScrollViewInstance>;
  /** Told when the scrolled content changes size, for a page that keeps its end in view (a chat). */
  onContentSizeChange?: () => void;
  /** Pull down to refresh a list: give both (see `usePullRefresh`), or let lists inside join with `useRegisterRefresh`. Scrolling screens only. */
  onRefresh?: () => void;
  refreshing?: boolean;
  /** Space between the screen's direct children. Defaults to space-4; use space-6 or more between separate sections. */
  gap?: number;
}

/** A screen's outer frame: color-bg background, safe areas, and the 20px (space-5) side padding. */
export function Screen({ children, scroll = true, edges = ["top", "bottom", "left", "right"], header, footer, footerFlush = false, keyboardInsets = false, scrollRef, onContentSizeChange, onRefresh, refreshing = false, gap = space[4] }: ScreenProps) {
  const { color } = useTheme();
  const content = { padding: space[5], gap } as const;
  const refreshers = useRef(new Set<Refresher>());
  const [joined, setJoined] = useState(false);
  const [pulling, setPulling] = useState(false);
  const register = useCallback((refresh: Refresher) => {
    refreshers.current.add(refresh);
    setJoined(true);
    return () => {
      refreshers.current.delete(refresh);
      setJoined(refreshers.current.size > 0);
    };
  }, []);
  const pullAll = useCallback(async () => {
    setPulling(true);
    try {
      await Promise.allSettled([...refreshers.current].map((r) => r()));
    } finally {
      setPulling(false);
    }
  }, []);
  const pull = onRefresh ?? (joined ? pullAll : undefined);

  const body = (
    <SafeAreaView edges={header ? edges.filter((e) => e !== "top") : edges} style={{ flex: 1, backgroundColor: color.bg }}>
      {scroll ? (
        <ScrollView ref={scrollRef} contentContainerStyle={content} keyboardShouldPersistTaps="handled"
          // Drag the keyboard away with the page on iOS; elsewhere any drag closes it.
          keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
          automaticallyAdjustKeyboardInsets={keyboardInsets}
          onContentSizeChange={onContentSizeChange}
          refreshControl={pull ? <RefreshControl refreshing={refreshing || pulling} onRefresh={pull} tintColor={color.textMuted} colors={[color.primary]} progressBackgroundColor={color.surface} /> : undefined}
        >
          <RefreshContext.Provider value={register}>{children}</RefreshContext.Provider>
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, content]}>{children}</View>
      )}
      {footer ? footerFlush ? footer : <View style={{ paddingHorizontal: space[5] }}>{footer}</View> : null}
    </SafeAreaView>
  );

  // Android apps are edge to edge, so the window doesn't shrink for the keyboard: make room ourselves.
  // (iOS does it with the ScrollView's own insets, above.)
  const page =
    keyboardInsets && Platform.OS === "android" ? (
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: color.bg }}>
        {body}
      </KeyboardAvoidingView>
    ) : (
      body
    );

  if (!header) return page;
  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      {header}
      {page}
    </View>
  );
}
