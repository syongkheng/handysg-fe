import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState } from "react-native";
import { notificationsApi } from "@/api/notifications";
import { useSession, useSessionActions } from "@/auth/SessionProvider";
import { reconnectDelay } from "./backoff";
import {
  EventsBusContext,
  EventsConnectedContext,
  type EventsBus,
} from "./EventsContext";
import { runEventStream, StreamRefused, type EventSignal } from "./eventStream";

export {
  LIVE_POLL_SLOWDOWN,
  useEventSignals,
  useEventsConnected,
  useOnEventsConnected,
} from "./EventsContext";

/** Far past the last backoff step, so a 429 waits as long as the slowest retry. */
const MAX_BACKOFF_ATTEMPT = 99;

const isAway = (state: string | null | undefined) =>
  state === "background" || state === "inactive";

/** Asks for something that needs a token, so an expired one is renewed (the API client does that on a 401). */
const renewAccess = (token: string | null) =>
  notificationsApi.list(token).then(
    () => undefined,
    () => undefined,
  );

/**
 * The one live connection (Server-Sent Events, GET /events) for the signed-in person, kept across
 * every screen. It carries signals only; what a signal changes is fetched through the normal
 * endpoints, and after every (re)connect everything is fetched once more, because nothing is
 * replayed. Reconnects with backoff (1, 2, 5, then 15 seconds, with jitter; twice that after a 429; never after a 403, until the account changes), closes in the
 * background and on sign-out, and gives up quietly on any failure: the polls keep working, only
 * slower while connected. A refused token is renewed once, then backed off like any other failure.
 * Without a settled, signed-in account it makes no request.
 */
export function EventsProvider({ children }: { children: ReactNode }) {
  const session = useSession();
  const { getAccessToken } = useSessionActions();
  const userId =
    session.status === "signedIn" && session.user.ageStatus === "OK"
      ? session.user.publicId
      : undefined;
  const [connected, setConnected] = useState(false);
  const signalHandlers = useRef(new Set<(s: EventSignal) => void>());
  const connectedHandlers = useRef(new Set<() => void>());

  const bus = useMemo<EventsBus>(
    () => ({
      onSignal: (h) => {
        signalHandlers.current.add(h);
        return () => void signalHandlers.current.delete(h);
      },
      onConnected: (h) => {
        connectedHandlers.current.add(h);
        return () => void connectedHandlers.current.delete(h);
      },
    }),
    [],
  );

  const tokenFor = useRef(getAccessToken);
  useEffect(() => {
    tokenFor.current = getAccessToken;
  }, [getAccessToken]);

  const start = useCallback(() => {
    let stopped = false;
    let away = isAway(AppState.currentState);
    let abort: AbortController | undefined;
    let wake: (() => void) | undefined;
    let attempt = 0;
    let renewed = false;
    let running = false;
    // A 403 (suspended, locked, no date of birth) won't change by asking again: quiet until the account does.
    let halted = false;

    /** A pause that `wake()` can cut short (going to the background, coming back, stopping). */
    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        const timer = setTimeout(done, ms);
        function done() {
          clearTimeout(timer);
          wake = undefined;
          resolve();
        }
        wake = done;
      });

    async function loop() {
      if (running || halted) return;
      running = true;
      try {
        while (!stopped && !away) {
          const token = tokenFor.current();
          if (!token) {
            await wait(reconnectDelay(attempt++));
            continue;
          }
          const controller = new AbortController();
          abort = controller;
          let slowDown = false;
          try {
            await runEventStream(token, controller.signal, {
              onOpen: () => {
                attempt = 0;
                renewed = false;
                setConnected(true);
                connectedHandlers.current.forEach((h) => h());
              },
              onSignal: (s) => signalHandlers.current.forEach((h) => h(s)),
            });
          } catch (e) {
            if (
              e instanceof StreamRefused &&
              e.httpStatus === 401 &&
              !renewed &&
              !controller.signal.aborted
            ) {
              renewed = true;
              await renewAccess(token);
              continue;
            }
            if (e instanceof StreamRefused && !controller.signal.aborted) {
              if (e.httpStatus === 403) halted = true;
              else if (e.httpStatus === 429) slowDown = true;
            }
          }
          setConnected(false);
          if (stopped || away || halted) break;
          // Too many requests: wait longer than the slowest retry, not the normal backoff.
          await wait(slowDown ? reconnectDelay(MAX_BACKOFF_ATTEMPT) * 2 : reconnectDelay(attempt++));
        }
      } finally {
        running = false;
        setConnected(false);
      }
    }

    const sub = AppState.addEventListener("change", (next) => {
      const was = away;
      away = isAway(next);
      if (away) {
        abort?.abort();
        wake?.();
      } else if (was && !halted) {
        attempt = 0;
        if (running) wake?.();
        else void loop();
      }
    });
    void loop();
    return () => {
      stopped = true;
      abort?.abort();
      wake?.();
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (!userId) return;
    return start();
  }, [userId, start]);

  return (
    <EventsBusContext.Provider value={bus}>
      <EventsConnectedContext.Provider value={connected}>
        {children}
      </EventsConnectedContext.Provider>
    </EventsBusContext.Provider>
  );
}
