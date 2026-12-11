import { act, renderHook } from "@testing-library/react-native";
import { createElement, type ReactNode } from "react";
import { EventsBusContext, EventsConnectedContext, type EventsBus } from "@/features/events/EventsContext";
import type { EventSignal } from "@/features/events/eventStream";
import { useLiveData } from "./useLiveData";

jest.mock("expo-router", () => ({
  useFocusEffect: (effect: () => void | (() => void)) => {
    const { useEffect } = jest.requireActual("react");
    useEffect(() => effect(), [effect]);
  },
}));

const signal = (jobId: string, type: string = "job"): EventSignal => ({ type, jobId, kind: "ACCEPTED", side: "CUSTOMER", by: "HANDYMAN", trade: "PLUMBER" }) as EventSignal;

function fakeBus() {
  const signals = new Set<(s: EventSignal) => void>();
  const connected = new Set<() => void>();
  const bus: EventsBus = {
    onSignal: (h) => {
      signals.add(h);
      return () => void signals.delete(h);
    },
    onConnected: (h) => {
      connected.add(h);
      return () => void connected.delete(h);
    },
  };
  return { bus, send: (s: EventSignal) => signals.forEach((h) => h(s)), reconnect: () => connected.forEach((h) => h()) };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());
const advance = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));

const setup = async (options: Parameters<typeof useLiveData>[2]) => {
  const { bus, send, reconnect } = fakeBus();
  const load = jest.fn(async () => "data");
  const wrapper = ({ children }: { children: ReactNode }) => createElement(EventsBusContext.Provider, { value: bus }, createElement(EventsConnectedContext.Provider, { value: true }, children));
  await renderHook(() => useLiveData(load, undefined, options), { wrapper });
  await act(async () => {});
  load.mockClear();
  return { load, send: (s: EventSignal) => act(async () => send(s)), reconnect: () => act(async () => reconnect()) };
};

describe("useLiveData and the live stream", () => {
  it("refreshes for a signal about its own job only, a burst as one, within the debounce", async () => {
    const { load, send } = await setup({ signals: "abc12345" });
    await send(signal("other999"));
    await advance(1_000);
    expect(load).not.toHaveBeenCalled();
    await send(signal("abc12345"));
    await send(signal("abc12345", "message"));
    await advance(299);
    expect(load).not.toHaveBeenCalled();
    await advance(1);
    expect(load).toHaveBeenCalledTimes(1);
    await send(signal("abc12345"));
    await advance(300);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("other jobs' signals don't delay or add to a refresh", async () => {
    const { load, send } = await setup({ signals: "abc12345" });
    await send(signal("abc12345"));
    await advance(200);
    await send(signal("other999"));
    await advance(100);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("refreshes for any signal when asked for 'any', and again after a reconnect", async () => {
    const { load, send, reconnect } = await setup({ signals: "any" });
    await send(signal("whatever"));
    await advance(300);
    expect(load).toHaveBeenCalledTimes(1);
    await advance(3_000);
    await reconnect();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("skips the connect refetch when the first load only just finished", async () => {
    const { load, reconnect } = await setup({ signals: "any" });
    await advance(2_900);
    await reconnect();
    expect(load).not.toHaveBeenCalled();
    await advance(200);
    await reconnect();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("ignores the stream when it didn't ask", async () => {
    const { load, send, reconnect } = await setup(undefined);
    await send(signal("abc12345"));
    await advance(5_000);
    await reconnect();
    expect(load).not.toHaveBeenCalled();
  });
});
