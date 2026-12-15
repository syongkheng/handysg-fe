import { AppState } from "react-native";
import { useFonts } from "expo-font";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavigationThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useState } from "react";
// The background location task must exist at the top level of the bundle, not inside a component.
import "@/features/tracking/travelTask";
import { SessionProvider, useSession } from "@/auth/SessionProvider";
import { EventBanner } from "@/features/events/EventBanner";
import { EventsProvider } from "@/features/events/EventsProvider";
import { LaunchPage } from "@/hooks/useGoBack";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { initLanguage, refreshSystemLanguage } from "@/i18n";
import { fontAssets, ThemeProvider, useTheme, WebKeyboard } from "@/theme";

// Whatever URL the app opens at, the tabs sit underneath, so modals like log-in always have something to close back to.
export const unstable_settings = { anchor: "(tabs)" };

// Keep the splash screen up until Inter has loaded, so text never flashes in the system font.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts(fontAssets);
  // The saved language (or the phone's) is read before the first screen, so nothing flashes in English.
  const [languageReady, setLanguageReady] = useState(false);
  useEffect(() => {
    initLanguage().finally(() => setLanguageReady(true));
    // Following the phone: pick up a changed phone language when the app comes back.
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") refreshSystemLanguage();
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if ((loaded || error) && languageReady) SplashScreen.hideAsync();
  }, [loaded, error, languageReady]);

  // If the fonts fail to load, carry on with the system font rather than a blank screen.
  if ((!loaded && !error) || !languageReady) return null;

  return (
    <ThemeProvider>
      <WebKeyboard />
      <SessionProvider>
        <AppStack />
      </SessionProvider>
    </ThemeProvider>
  );
}

function AppStack() {
  const { scheme, color } = useTheme();
  const reducedMotion = useReducedMotion();
  // An account with no date of birth, or locked for being under 18, gets that page instead of the
  // app. The router drops guarded pages from history and refuses links to them.
  const session = useSession();
  const gated = session.status === "signedIn" && session.user.ageStatus !== "OK";

  // React Navigation draws headers and screen backgrounds from its own theme: feed it our tokens.
  const navTheme = useMemo(() => {
    const base = scheme === "dark" ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: { ...base.colors, primary: color.primary, background: color.bg, card: color.surface, text: color.text, border: color.border },
    };
  }, [scheme, color]);

  return (
    <NavigationThemeProvider value={navTheme}>
      {/* One live stream for the whole signed-in app, and the banner it feeds, above every screen. */}
      <EventsProvider>
        <StatusBar style={scheme === "dark" ? "light" : "dark"} />
        <LaunchPage>
          <Stack
            screenOptions={{
              contentStyle: { backgroundColor: color.bg },
              // No native headers anywhere: every page draws its own <AppBar /> (see CLAUDE.md, App rules).
              headerShown: false,
              // The platform's own push and modal transitions; with reduced motion, a plain cross-fade (no sliding).
              animation: reducedMotion ? "fade" : "default",
            }}
          >
            <Stack.Protected guard={gated} redirectTo="/">
              <Stack.Screen name="date-of-birth" options={{ gestureEnabled: false }} />
            </Stack.Protected>
            <Stack.Protected guard={!gated} redirectTo="/date-of-birth">
              <Stack.Screen name="(tabs)" />
              {/* Log-in and sign-up: one modal with its own stack inside (src/app/(auth)/_layout.tsx). */}
              <Stack.Screen name="(auth)" options={{ presentation: "modal" }} />
              <Stack.Screen name="diagnostics" />
              <Stack.Screen name="data-usage" />
              <Stack.Screen name="language" />
              {/* Post a job: a modal over Home, like the wireframe's full-screen booking sheet. */}
              <Stack.Screen name="book/[trade]" options={{ presentation: "modal" }} />
              <Stack.Screen name="job/[id]" />
              <Stack.Screen name="job/[id]/messages" />
              <Stack.Screen name="job/[id]/offers/[offerId]" />
              <Stack.Screen name="job/[id]/report" options={{ presentation: "modal" }} />
              <Stack.Screen name="work/preferences" />
              <Stack.Screen name="work/[id]" />
              <Stack.Screen name="work/[id]/messages" />
              <Stack.Screen name="work/[id]/report" options={{ presentation: "modal" }} />
              <Stack.Screen name="addresses" />
              <Stack.Screen name="statements/index" />
              <Stack.Screen name="statements/[jobId]" />
              <Stack.Screen name="support/index" />
              <Stack.Screen name="support/new" />
              <Stack.Screen name="support/[id]" />
              <Stack.Screen name="notifications" />
              <Stack.Screen name="account/password" />
              <Stack.Screen name="account/sign-in-methods" />
              <Stack.Screen name="handyman" />
              <Stack.Screen name="handyman/[trade]" />
              <Stack.Screen name="admin/[id]" />
              <Stack.Screen name="admin/report/[id]" />
              <Stack.Screen name="admin/job/[id]" />
              <Stack.Screen name="admin/support/[id]" />
            </Stack.Protected>
            {/* Open to everyone, locked or not: the legal pages, Help and safety and the account's PDPA rights. */}
            <Stack.Screen name="terms" />
            <Stack.Screen name="privacy" />
            <Stack.Screen name="help" />
            <Stack.Screen name="account/export" />
            <Stack.Screen name="account/delete" options={{ gestureEnabled: false }} />
          </Stack>
        </LaunchPage>
        <EventBanner />
      </EventsProvider>
    </NavigationThemeProvider>
  );
}
