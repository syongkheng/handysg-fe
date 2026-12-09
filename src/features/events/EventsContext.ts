import { createContext, useContext, useEffect, useRef } from "react";
import type { EventSignal } from "./eventStream";

/** While the live stream is connected, the polls that remain are only a safety net: this many times slower. */
export const LIVE_POLL_SLOWDOWN = 4;

type SignalHandler = (signal: EventSignal) => void;
type ConnectedHandler = () => void;

export interface EventsBus {
  onSignal: (handler: SignalHandler) => () => void;
  onConnected: (handler: ConnectedHandler) => () => void;
}

const NO_BUS: EventsBus = {
  onSignal: () => () => undefined,
  onConnected: () => () => undefined,
};

export const EventsBusContext = createContext<EventsBus>(NO_BUS);
export const EventsConnectedContext = createContext(false);

/** Whether the live stream is open right now. False outside the provider (signed out, tests). */
export function useEventsConnected(): boolean {
  return useContext(EventsConnectedContext);
}

/** Runs `handler` for every signal the stream delivers. The latest handler is always the one called. */
export function useEventSignals(handler: SignalHandler): void {
  const bus = useContext(EventsBusContext);
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  }, [handler]);
  useEffect(() => bus.onSignal((s) => latest.current(s)), [bus]);
}

/** Runs `handler` each time the stream (re)connects: refetch everything then, so nothing missed is lost. */
export function useOnEventsConnected(handler: () => void): void {
  const bus = useContext(EventsBusContext);
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  }, [handler]);
  useEffect(() => bus.onConnected(() => latest.current()), [bus]);
}
