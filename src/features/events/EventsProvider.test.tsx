import { act, render } from "@testing-library/react-native";
import { useEffect } from "react";
import { AppState, type AppStateStatus } from "react-native";
import { notificationsApi } from "@/api/notifications";
import { EventsProvider } from "./EventsProvider";
import {
  useEventSignals,
  useEventsConnected,
  useOnEventsConnected,
} from "./EventsContext";
import {
  runEventStream,
  StreamRefused,
  type EventSignal,
  type StreamHandlers,
} from "./eventStream";

jest.mock("./eventStream", () => {
  const actual = jest.requireActual("./eventStream");
  return { ...actual, runEventStream: jest.fn() };
});

let mockSession:
  | { status: "guest" }
  | { status: "signedIn"; user: { publicId: string; ageStatus: string } } = {
  status: "guest",
};
let mockToken: string | null = "tok-1";
jest.mock("@/auth/SessionProvider", () => ({
  useSession: () => mockSession,
  useSessionActions: () => ({ getAccessToken: () => mockToken }),
}));

const signedIn = {
  status: "signedIn",
  user: { publicId: "u1", ageStatus: "OK" },
} as const;
const signal: EventSignal = {
  type: "message",
  jobId: "aZ3kP9qL",
  kind: "MESSAGE",
  side: "HANDYMAN",
  by: "CUSTOMER",
  trade: "PLUMBER",
};

/** Every stream the provider opened, each controllable from the test. */
interface Call {
  token: string;
  signal: AbortSignal;
  handlers: StreamHandlers;
  end: () => void;
  fail: (e: unknown) => void;
}
let calls: Call[] = [];
const runMock = runEventStream as jest.Mock;

let appStateListener: (s: AppStateStatus) => void = () => {};
const removeAppState = jest.fn();

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(Math, "random").mockReturnValue(0);
  mockSession = signedIn;
  mockToken = "tok-1";
  calls = [];
  runMock.mockReset();
  runMock.mockImplementation(
    (token: string, abortSignal: AbortSignal, handlers: StreamHandlers) =>
      new Promise<void>((resolve, reject) => {
        const call = {
          token,
          signal: abortSignal,
          handlers,
          end: resolve,
          fail: reject,
        };
        abortSignal.addEventListener("abort", () =>
          reject(new DOMException("Aborted", "AbortError")),
        );
        calls.push(call);
      }),
  );
  (notificationsApi.list as jest.Mock).mockClear();
  jest.spyOn(AppState, "addEventListener").mockImplementation((_t, h) => {
    appStateListener = h as (s: AppStateStatus) => void;
    return { remove: removeAppState } as never;
  });
  Object.defineProperty(AppState, "currentState", {
    value: "active",
    configurable: true,
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const advance = (ms: number) =>
  act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
const flush = () =>
  act(async () => void (await jest.advanceTimersByTimeAsync(0)));

function Probe({
  onSignal,
  onConnected,
}: {
  onSignal?: (s: EventSignal) => void;
  onConnected?: () => void;
}) {
  useEventSignals(onSignal ?? (() => {}));
  useOnEventsConnected(onConnected ?? (() => {}));
  return null;
}
const seen = { connected: false };
function State() {
  const connected = useEventsConnected();
  useEffect(() => {
    seen.connected = connected;
  }, [connected]);
  return null;
}
const tree = (
  props: { onSignal?: (s: EventSignal) => void; onConnected?: () => void } = {},
) => (
  <EventsProvider>
    <State />
    <Probe {...props} />
  </EventsProvider>
);

describe("EventsProvider", () => {
  it("makes no request when signed out, or while the age page is up", async () => {
    mockSession = { status: "guest" };
    const view = await render(tree());
    await advance(60_000);
    expect(runMock).not.toHaveBeenCalled();
    mockSession = {
      status: "signedIn",
      user: { publicId: "u1", ageStatus: "REQUIRED" },
    };
    await view.rerender(tree());
    expect(runMock).not.toHaveBeenCalled();
  });

  it("opens one stream with the access token, and says connected once it is open", async () => {
    const onConnected = jest.fn();
    await render(tree({ onConnected }));
    await flush();
    expect(calls).toHaveLength(1);
    expect(calls[0].token).toBe("tok-1");
    expect(seen.connected).toBe(false);
    await act(async () => calls[0].handlers.onOpen());
    expect(seen.connected).toBe(true);
    expect(onConnected).toHaveBeenCalledTimes(1);
  });

  it("hands signals to whoever listens", async () => {
    const onSignal = jest.fn();
    await render(tree({ onSignal }));
    await flush();
    await act(async () => calls[0].handlers.onOpen());
    await act(async () => calls[0].handlers.onSignal(signal));
    expect(onSignal).toHaveBeenCalledWith(signal);
  });

  it("reconnects with backoff 1s, 2s, 5s, 15s, 15s, and starts over after a good connection", async () => {
    await render(tree());
    await flush();
    for (const wait of [1_000, 2_000, 5_000, 15_000, 15_000]) {
      const n = calls.length;
      await act(async () => calls[n - 1].fail(new StreamRefused(503)));
      await advance(wait - 1);
      expect(calls).toHaveLength(n);
      await advance(1);
      expect(calls).toHaveLength(n + 1);
    }
    const n = calls.length;
    await act(async () => calls[n - 1].handlers.onOpen());
    await act(async () => calls[n - 1].end());
    await advance(1_000);
    expect(calls).toHaveLength(n + 1);
    expect(seen.connected).toBe(false);
  });

  it("renews the session once on a 401, then backs off instead of looping", async () => {
    await render(tree());
    await flush();
    await act(async () => calls[0].fail(new StreamRefused(401)));
    await flush();
    expect(notificationsApi.list).toHaveBeenCalledTimes(1);
    expect(calls).toHaveLength(2);
    await act(async () => calls[1].fail(new StreamRefused(401)));
    await flush();
    expect(notificationsApi.list).toHaveBeenCalledTimes(1);
    expect(calls).toHaveLength(2);
    await advance(1_000);
    expect(calls).toHaveLength(3);
  });

  it("closes in the background and reconnects on coming back", async () => {
    await render(tree());
    await flush();
    await act(async () => calls[0].handlers.onOpen());
    await act(async () => appStateListener("background"));
    await flush();
    expect(calls[0].signal.aborted).toBe(true);
    expect(seen.connected).toBe(false);
    await advance(60_000);
    expect(calls).toHaveLength(1);
    await act(async () => appStateListener("active"));
    await flush();
    expect(calls).toHaveLength(2);
    expect(calls[1].signal.aborted).toBe(false);
  });

  it("does not start while the app is in the background", async () => {
    Object.defineProperty(AppState, "currentState", {
      value: "background",
      configurable: true,
    });
    await render(tree());
    await advance(30_000);
    expect(runMock).not.toHaveBeenCalled();
    await act(async () => appStateListener("active"));
    await flush();
    expect(runMock).toHaveBeenCalledTimes(1);
  });

  it("closes on sign-out and stays closed", async () => {
    const view = await render(tree());
    await flush();
    await act(async () => calls[0].handlers.onOpen());
    mockSession = { status: "guest" };
    await view.rerender(tree());
    await flush();
    expect(calls[0].signal.aborted).toBe(true);
    expect(seen.connected).toBe(false);
    await advance(60_000);
    expect(calls).toHaveLength(1);
    expect(removeAppState).toHaveBeenCalled();
  });

  it("aborts cleanly on unmount and never reconnects", async () => {
    const view = await render(tree());
    await flush();
    await view.unmount();
    expect(calls[0].signal.aborted).toBe(true);
    await advance(60_000);
    expect(calls).toHaveLength(1);
  });

  it("waits and tries again when there is no token yet", async () => {
    mockToken = null;
    await render(tree());
    await advance(500);
    expect(runMock).not.toHaveBeenCalled();
    mockToken = "tok-2";
    await advance(1_000);
    expect(calls[0].token).toBe("tok-2");
  });

  it("stops after a 403 until the account changes, even coming back to the app", async () => {
    const view = await render(tree());
    await flush();
    await act(async () => calls[0].fail(new StreamRefused(403)));
    await advance(120_000);
    expect(calls).toHaveLength(1);
    await act(async () => appStateListener("background"));
    await act(async () => appStateListener("active"));
    await advance(60_000);
    expect(calls).toHaveLength(1);
    mockSession = {
      status: "signedIn",
      user: { publicId: "u2", ageStatus: "OK" },
    };
    await view.rerender(tree());
    await flush();
    expect(calls).toHaveLength(2);
  });

  it("waits twice the longest backoff after a 429, and carries on after that", async () => {
    await render(tree());
    await flush();
    await act(async () => calls[0].fail(new StreamRefused(429)));
    await advance(29_999);
    expect(calls).toHaveLength(1);
    await advance(1);
    expect(calls).toHaveLength(2);
    // and a 429 doesn't spoil the normal backoff after it
    await act(async () => calls[1].fail(new StreamRefused(503)));
    await advance(1_000);
    expect(calls).toHaveLength(3);
  });
});
