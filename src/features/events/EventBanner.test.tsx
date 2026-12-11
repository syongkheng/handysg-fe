import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AccessibilityInfo, Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ThemeProvider } from "@/theme";
import {
  claimsSwipe,
  dismissesBanner,
  EventBanner,
  isViewingJob,
} from "./EventBanner";
import { EventsBusContext, type EventsBus } from "./EventsContext";
import type { EventSignal, JobSignal } from "./eventStream";
import { BANNER_SHOW_MS } from "./bannerQueue";

let mockPath = "/";
const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  usePathname: () => mockPath,
  useRouter: () => ({ push: mockPush }),
}));
let mockSession:
  | { status: "guest" }
  | { status: "signedIn"; user: { publicId: string } } = {
  status: "signedIn",
  user: { publicId: "u1" },
};
jest.mock("@/auth/SessionProvider", () => ({ useSession: () => mockSession }));
let mockReduced = false;
jest.mock("@/hooks/useReducedMotion", () => ({
  useReducedMotion: () => mockReduced,
}));

const handlers = new Set<(s: EventSignal) => void>();
const bus: EventsBus = {
  onSignal: (h) => {
    handlers.add(h);
    return () => void handlers.delete(h);
  },
  onConnected: () => () => undefined,
};
const sig = (over: Partial<JobSignal> = {}): EventSignal => ({
  type: "message",
  jobId: "aZ3kP9qL",
  kind: "MESSAGE",
  side: "CUSTOMER",
  by: "HANDYMAN",
  trade: "PLUMBER",
  ...over,
});
const send = (s: EventSignal) => act(async () => handlers.forEach((h) => h(s)));
const advance = (ms: number) =>
  act(async () => void (await jest.advanceTimersByTimeAsync(ms)));

const tree = () => (
  <ThemeProvider initialPreference="light">
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, left: 0, right: 0, bottom: 34 },
      }}
    >
      <EventsBusContext.Provider value={bus}>
        <EventBanner />
      </EventsBusContext.Provider>
    </SafeAreaProvider>
  </ThemeProvider>
);
const show = () => render(tree());
/** The app navigated: the banner re-renders with the new path. */
const go = async (view: Awaited<ReturnType<typeof show>>, path: string) => {
  mockPath = path;
  await view.rerender(tree());
};

beforeEach(() => {
  jest.useFakeTimers();
  mockPath = "/";
  mockReduced = false;
  mockSession = { status: "signedIn", user: { publicId: "u1" } };
  mockPush.mockClear();
  handlers.clear();
});
afterEach(() => jest.useRealTimers());

describe("EventBanner", () => {
  it("shows a membership banner with no tier or count, opens Membership, and stays quiet while it is open", async () => {
    const view = await show();
    await send({ type: "MEMBERSHIP", kind: "TIER_UP", role: "CUSTOMER" });
    expect(screen.getByText("Your membership level changed")).toBeOnTheScreen();
    expect(screen.queryByText(/Gold|Silver|Bronze|Platinum|Black/)).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: /Your membership level changed/ }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/membership" });
    await advance(6000);
    await go(view, "/membership");
    await send({ type: "MEMBERSHIP", kind: "TIER_DOWN_WARNING_7", role: "HANDYMAN" });
    expect(screen.queryByTestId("event-banner")).toBeNull();
  });

  it("shows a message banner with the trade, never any content, and clears the status bar", async () => {
    await show();
    expect(screen.queryByTestId("event-banner")).toBeNull();
    await send(sig({ ...({ body: "my number is 9123 4567" } as object) }));
    expect(screen.getByText("New message")).toBeOnTheScreen();
    expect(screen.getByText("Plumber job")).toBeOnTheScreen();
    expect(screen.queryByText(/9123/)).toBeNull();
    expect(
      screen.getByTestId("event-banner-frame").props.style.paddingTop,
    ).toBeGreaterThanOrEqual(47);
  });

  it("is one button of at least 44px, and has a 44px close", async () => {
    await show();
    await send(sig());
    const open = screen.getByRole("button", {
      name: "New message. Plumber job. Opens it.",
    });
    expect(open).toBeOnTheScreen();
    const style = [open.props.style].flat() as { minHeight?: number }[];
    expect(
      Math.max(...style.map((s) => s?.minHeight ?? 0)),
    ).toBeGreaterThanOrEqual(44);
    expect(screen.getByRole("button", { name: "Dismiss" })).toBeOnTheScreen();
  });

  it("says the same to a screen reader: a polite live region, and an announcement on iOS", async () => {
    const original = Platform.OS;
    Platform.OS = "ios";
    const announce = jest
      .spyOn(AccessibilityInfo, "announceForAccessibility")
      .mockImplementation(() => {});
    await show();
    await send(sig());
    expect(
      screen.getByTestId("event-banner").props.accessibilityLiveRegion,
    ).toBe("polite");
    expect(announce).toHaveBeenCalledWith("New message. Plumber job");
    Platform.OS = original;
  });

  it.each([
    ["CUSTOMER", "MESSAGE", "/job/[id]/messages"],
    ["HANDYMAN", "MESSAGE", "/work/[id]/messages"],
    ["CUSTOMER", "ACCEPTED", "/job/[id]"],
    ["HANDYMAN", "CANCELLED", "/work/[id]"],
  ] as const)(
    "a tap opens the right page for the %s: %s",
    async (side, kind, pathname) => {
      await show();
      await send(
        sig({
          side,
          kind,
          by: side === "CUSTOMER" ? "HANDYMAN" : "CUSTOMER",
          type: kind === "MESSAGE" ? "message" : "job",
        }),
      );
      await fireEvent.press(
        screen.getByRole("button", { name: /Opens it\.$/ }),
      );
      expect(mockPush).toHaveBeenCalledWith({
        pathname,
        params: { id: "aZ3kP9qL" },
      });
      await advance(300);
      expect(screen.queryByTestId("event-banner")).toBeNull();
    },
  );

  it("uses the warning look when the person must answer, the calm one otherwise", async () => {
    await show();
    await send(sig({ kind: "QUOTE_SENT", type: "job" }));
    const look = () =>
      Object.assign(
        {},
        ...[screen.getByTestId("event-banner").props.style].flat(),
      );
    const warn = look();
    expect(screen.getByText("Quote to approve")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Dismiss" }));
    await advance(300);
    await send(sig({ kind: "ACCEPTED", type: "job" }));
    expect(look().borderTopColor).not.toBe(warn.borderTopColor);
    expect(look().backgroundColor).not.toBe(warn.backgroundColor);
  });

  it("never shows for your own action, or a step it has no words for", async () => {
    await show();
    await send(sig({ by: "CUSTOMER" }));
    await send(sig({ kind: "STARTED", type: "job" }));
    expect(screen.queryByTestId("event-banner")).toBeNull();
  });

  it("never shows for the job you're looking at, and clears when you open it", async () => {
    const view = await show();
    for (const path of [
      "/job/aZ3kP9qL",
      "/job/aZ3kP9qL/messages",
      "/work/aZ3kP9qL",
      "/work/aZ3kP9qL/report",
    ]) {
      await go(view, path);
      await send(sig());
    }
    expect(screen.queryByTestId("event-banner")).toBeNull();
    await go(view, "/job/other001");
    await send(sig());
    expect(screen.getByText("New message")).toBeOnTheScreen();
    await go(view, "/job/aZ3kP9qL/messages");
    await advance(300);
    expect(screen.queryByTestId("event-banner")).toBeNull();
  });

  it("matches only that job's own pages", () => {
    expect(isViewingJob("/job/aZ3kP9qL", "aZ3kP9qL")).toBe(true);
    expect(isViewingJob("/job/aZ3kP9qLx", "aZ3kP9qL")).toBe(false);
    expect(isViewingJob("/jobs", "aZ3kP9qL")).toBe(false);
  });

  it("collapses repeats into one banner", async () => {
    await show();
    await send(sig());
    await send(sig());
    await send(sig());
    expect(screen.getAllByTestId("event-banner")).toHaveLength(1);
    expect(screen.getByText("3 new messages")).toBeOnTheScreen();
  });

  it("goes by itself after about 5 seconds, and the timer starts over on a repeat", async () => {
    await show();
    await send(sig());
    await advance(BANNER_SHOW_MS - 1_000);
    await send(sig());
    await advance(BANNER_SHOW_MS - 1_000);
    expect(screen.getByText("2 new messages")).toBeOnTheScreen();
    await advance(1_000);
    await advance(300); // the slide away
    expect(screen.queryByTestId("event-banner")).toBeNull();
  });

  it("is dismissed by the close button, and by a swipe up", async () => {
    await show();
    await send(sig());
    await fireEvent.press(screen.getByRole("button", { name: "Dismiss" }));
    await advance(300);
    expect(screen.queryByTestId("event-banner")).toBeNull();
  });

  it("a swipe up dismisses; a sideways or short one doesn't", () => {
    expect(claimsSwipe({ dx: 2, dy: -20 })).toBe(true);
    expect(claimsSwipe({ dx: 30, dy: -20 })).toBe(false);
    expect(claimsSwipe({ dx: 0, dy: 5 })).toBe(false);
    expect(dismissesBanner({ dy: -40 })).toBe(true);
    expect(dismissesBanner({ dy: -10 })).toBe(false);
  });

  it("appears and disappears at once under reduced motion", async () => {
    mockReduced = true;
    await show();
    await send(sig());
    expect(screen.getByTestId("event-banner")).toBeOnTheScreen();
    await advance(BANNER_SHOW_MS);
    expect(screen.queryByTestId("event-banner")).toBeNull();
  });

  it("a different job replaces the one on show once it has had its moment", async () => {
    await show();
    await send(sig());
    await advance(2_500);
    await send(sig({ jobId: "other001", kind: "ACCEPTED", type: "job" }));
    expect(screen.getByText("Handyman accepted your job")).toBeOnTheScreen();
    expect(screen.queryByText("New message")).toBeNull();
  });

  it("waits one pending banner behind a fresh one, then shows it", async () => {
    await show();
    await send(sig());
    await send(sig({ jobId: "other001", kind: "ACCEPTED", type: "job" }));
    expect(screen.getByText("New message")).toBeOnTheScreen();
    await advance(2_100);
    expect(screen.getByText("Handyman accepted your job")).toBeOnTheScreen();
  });

  it("drops the banner and the one waiting at sign-out, so nothing can be tapped", async () => {
    const view = await show();
    await send(sig());
    await send(sig({ jobId: "other001", kind: "ACCEPTED", type: "job" }));
    expect(screen.getByText("New message")).toBeOnTheScreen();
    mockSession = { status: "guest" };
    await view.rerender(tree());
    expect(screen.queryByTestId("event-banner")).toBeNull();
    expect(screen.queryByRole("button", { name: /Opens it\./ })).toBeNull();
    // the pending one doesn't come back later, nor does anything for a signed-out app
    await advance(10_000);
    expect(screen.queryByTestId("event-banner")).toBeNull();
    await send(sig());
    expect(screen.queryByTestId("event-banner")).toBeNull();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("starts clean when another account signs in", async () => {
    const view = await show();
    await send(sig());
    await send(sig({ jobId: "other001", kind: "ACCEPTED", type: "job" }));
    mockSession = { status: "signedIn", user: { publicId: "u2" } };
    await view.rerender(tree());
    expect(screen.queryByTestId("event-banner")).toBeNull();
    await advance(10_000);
    expect(screen.queryByTestId("event-banner")).toBeNull();
    await send(sig());
    expect(screen.getByText("New message")).toBeOnTheScreen();
  });
});
