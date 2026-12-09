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

const signal = (jobId: string, type: EventSignal["type"] = "job"): EventSignal => ({ type, jobId, kind: "ACCEPTED", side: "CUSTOMER", by: "HANDYMAN", trade: "PLUMBER" });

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
  it("refreshes for a signal about its own job only", async () => {
    const { load, send } = await setup({ signals: "abc12345" });
    await send(signal("other999"));
    expect(load).not.toHaveBeenCalled();
    await send(signal("abc12345"));
    await send(signal("abc12345", "message"));
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("refreshes for any signal when asked for 'any', and again after a reconnect", async () => {
    const { load, send, reconnect } = await setup({ signals: "any" });
    await send(signal("whatever"));
    expect(load).toHaveBeenCalledTimes(1);
    await reconnect();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("ignores the stream when it didn't ask", async () => {
    const { load, send, reconnect } = await setup(undefined);
    await send(signal("abc12345"));
    await reconnect();
    expect(load).not.toHaveBeenCalled();
  });
});
