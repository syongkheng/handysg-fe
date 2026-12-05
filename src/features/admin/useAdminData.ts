import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { adminErrorMessage, isAccessRefused } from "@/api/admin";
import { ApiError } from "@/api/ApiError";
import { useSessionActions } from "@/auth/SessionProvider";

export type AdminFailure = { kind: "notFound" | "refused" | "error"; message: string };

/**
 * Something audited that an admin is looking at. Loaded when the screen comes into focus or when
 * `load` changes (a filter), and at no other time: no polling. Only the newest request's answer is
 * used. "Not found" and "refused" throw away what was shown, and a refusal stops all asking.
 * `load` must be stable (useCallback).
 */
export function useAdminData<T>(load: (token: string | null, signal: AbortSignal) => Promise<T>) {
  const { getAccessToken } = useSessionActions();
  const [held, setHeld] = useState<{ source: typeof load; data?: T; failure?: AdminFailure }>();
  const latest = useRef(0);
  const refused = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const fail = useCallback(
    (e: unknown) => {
      latest.current++;
      const kind = isAccessRefused(e) ? "refused" : e instanceof ApiError && e.httpStatus === 404 ? "notFound" : "error";
      if (kind === "refused") refused.current = true;
      setHeld((was) => ({ source: load, data: kind === "error" && was?.source === load ? was.data : undefined, failure: { kind, message: adminErrorMessage(e) } }));
    },
    [load],
  );

  const fetch = useCallback(
    async (signal: AbortSignal) => {
      // Never for a screen that has gone: the access token may be another account's by now.
      if (!mounted.current || refused.current) return;
      const request = ++latest.current;
      const stale = () => !mounted.current || signal.aborted || request !== latest.current;
      try {
        const data = await load(getAccessToken(), signal);
        if (!stale()) setHeld({ source: load, data });
      } catch (e) {
        if (!stale()) fail(e);
      }
    },
    [load, getAccessToken, fail],
  );

  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      void fetch(controller.signal);
      return () => controller.abort();
    }, [fetch]),
  );

  const reload = useCallback(() => {
    setHeld(undefined);
    void fetch(new AbortController().signal);
  }, [fetch]);

  /** Shows the server's answer to a decision. Anything still loading is older, and is ignored. */
  const apply = useCallback(
    (data: T) => {
      latest.current++;
      setHeld({ source: load, data });
    },
    [load],
  );

  // What was loaded for another filter is never shown under this one.
  const current = held?.source === load || held?.failure?.kind === "refused" ? held : undefined;
  return { data: current?.data, failure: current?.failure, reload, apply, fail };
}
