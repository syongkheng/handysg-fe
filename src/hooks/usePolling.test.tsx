import { act, renderHook } from "@testing-library/react-native";
import { AppState, type AppStateStatus } from "react-native";
import { createElement, type ReactNode } from "react";
import { EventsConnectedContext } from "@/features/events/EventsContext";
import { usePolling } from "./usePolling";

// Focus is simulated: the effect runs while `mockFocused` is true.
let mockFocused = true;
jest.mock("expo-router", () => ({
  useFocusEffect: (effect: () => void | (() => void)) => {
    const { useEffect } = jest.requireActual("react");
    const now = mockFocused;
    useEffect(() => (now ? effect() : undefined), [effect, now]);
  },
}));

let listener: (state: AppStateStatus) => void = () => {};
const remove = jest.fn();

beforeEach(() => {
  jest.useFakeTimers();
  mockFocused = true;
  remove.mockClear();
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, handler) => {
    listener = handler as (state: AppStateStatus) => void;
    return { remove } as never;
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const advance = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
const away = (state: AppStateStatus) => act(async () => listener(state));

describe("usePolling", () => {
  it("runs every interval while in focus, and stops on unmount", async () => {
    const run = jest.fn(async () => {});
    const hook = await renderHook(() => usePolling(run, 10_000));
    expect(run).not.toHaveBeenCalled();
    await advance(10_000);
    await advance(10_000);
    expect(run).toHaveBeenCalledTimes(2);
    await hook.unmount();
    await advance(60_000);
    expect(run).toHaveBeenCalledTimes(2);
    expect(remove).toHaveBeenCalled();
  });

  it("does nothing without an interval", async () => {
    const run = jest.fn(async () => {});
    await renderHook(() => usePolling(run, undefined));
    await advance(60_000);
    expect(run).not.toHaveBeenCalled();
  });

  it("makes no request while the screen is out of focus", async () => {
    const run = jest.fn(async () => {});
    const hook = await renderHook(() => usePolling(run, 10_000));
    mockFocused = false;
    await hook.rerender(undefined);
    await advance(60_000);
    expect(run).not.toHaveBeenCalled();
  });

  it("pauses in the background and catches up on return", async () => {
    const run = jest.fn(async () => {});
    await renderHook(() => usePolling(run, 10_000));
    await away("background");
    await advance(60_000);
    expect(run).not.toHaveBeenCalled();
    await away("active");
    expect(run).toHaveBeenCalledTimes(1);
    await advance(10_000);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("never overlaps a slow run", async () => {
    let finish = () => {};
    const run = jest.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    await renderHook(() => usePolling(run, 10_000));
    await advance(10_000);
    await advance(60_000);
    await away("background");
    await away("active");
    expect(run).toHaveBeenCalledTimes(1);
    await act(async () => finish());
    await advance(10_000);
    expect(run).toHaveBeenCalledTimes(2);
  });

  describe("with the live stream", () => {
    const connected = (value: boolean) => {
      const Wrapper = ({ children }: { children: ReactNode }) => createElement(EventsConnectedContext.Provider, { value }, children);
      return Wrapper;
    };

    it("slows to a safety net while connected, and returns to the normal rate when it drops", async () => {
      const run = jest.fn(async () => {});
      let live = true;
      const wrapper = function Live({ children }: { children: ReactNode }) {
        return createElement(EventsConnectedContext.Provider, { value: live }, children);
      };
      const hook = await renderHook(() => usePolling(run, 10_000), { wrapper });
      await advance(39_000);
      expect(run).not.toHaveBeenCalled();
      await advance(1_000);
      expect(run).toHaveBeenCalledTimes(1);
      live = false;
      await hook.rerender(undefined);
      await advance(10_000);
      expect(run).toHaveBeenCalledTimes(2);
    });

    it("keeps its own rate when steady", async () => {
      const run = jest.fn(async () => {});
      await renderHook(() => usePolling(run, 10_000, { steady: true }), { wrapper: connected(true) });
      await advance(10_000);
      expect(run).toHaveBeenCalledTimes(1);
    });

    it("is not slowed without a stream", async () => {
      const run = jest.fn(async () => {});
      await renderHook(() => usePolling(run, 10_000), { wrapper: connected(false) });
      await advance(10_000);
      expect(run).toHaveBeenCalledTimes(1);
    });
  });
});
