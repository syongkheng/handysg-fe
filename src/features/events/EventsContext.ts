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

/** A burst of signals (one chat message can bring a few) makes one refresh, this long after the last. */
export const SIGNAL_DEBOUNCE_MS = 300;
/** A source whose load finished this recently doesn't load again just because the stream connected. */
export const CONNECT_FRESH_MS = 3_000;

/** Did a load finish (`loadedAt`, ms since 1970; 0 = never) too recently to be worth repeating on connect? */
export const loadedJustNow = (loadedAt: number): boolean => loadedAt > 0 && Date.now() - loadedAt < CONNECT_FRESH_MS;

/**
 * Runs `refresh` for the signals `match` accepts, but a burst of them only once: a trailing
 * `SIGNAL_DEBOUNCE_MS` after the last. Signals that don't match don't count or delay anything.
 */
export function useSignalRefresh(match: (signal: EventSignal) => boolean, refresh: () => void): void {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latest = useRef({ match, refresh });
  useEffect(() => {
    latest.current = { match, refresh };
  }, [match, refresh]);
  useEventSignals((signal) => {
    if (!latest.current.match(signal)) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = undefined;
      latest.current.refresh();
    }, SIGNAL_DEBOUNCE_MS);
  });
  useEffect(() => () => clearTimeout(timer.current), []);
}
