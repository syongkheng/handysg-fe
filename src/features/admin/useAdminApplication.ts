import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { adminApi, adminErrorMessage, isAccessRefused, type AdminApplication, type AdminApplicationDetail } from "@/api/admin";
import { ApiError } from "@/api/ApiError";
import { useSessionActions } from "@/auth/SessionProvider";

export interface LoadedApplication {
  application: AdminApplicationDetail;
  /** Device time when it was asked for, to know when its document link has run out. */
  fetchedAt: number;
}

export type Failure = { kind: "notFound" | "refused" | "error"; message: string };

/**
 * One application opened for review. Loads when the screen comes into focus, and when asked (the
 * server records every load in the audit log). Only the newest request's answer is used. "Not
 * found" and "refused" throw away what was shown; any other failure keeps it and says so.
 */
export function useAdminApplication(id: string) {
  const { getAccessToken } = useSessionActions();
  const [loaded, setLoaded] = useState<LoadedApplication>();
  const [failure, setFailure] = useState<Failure>();
  const latest = useRef(0);
  const refused = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const fail = useCallback((e: unknown) => {
    const kind = isAccessRefused(e) ? "refused" : e instanceof ApiError && e.httpStatus === 404 ? "notFound" : "error";
    if (kind !== "error") {
      latest.current++;
      refused.current = kind === "refused";
      setLoaded(undefined);
    }
    setFailure({ kind, message: adminErrorMessage(e) });
  }, []);

  /** Resolves with what was loaded, or undefined if it failed or no longer matters. Never rejects. */
  const load = useCallback(
    async (signal?: AbortSignal): Promise<LoadedApplication | undefined> => {
      // Never for a screen that has gone: the access token may be another account's by now.
      if (!mounted.current || refused.current) return undefined;
      const request = ++latest.current;
      const stale = () => !mounted.current || signal?.aborted || request !== latest.current;
      const fetchedAt = Date.now();
      try {
        const application = await adminApi.application(id, getAccessToken(), signal);
        if (stale()) return undefined;
        const next = { application, fetchedAt };
        setLoaded(next);
        setFailure(undefined);
        return next;
      } catch (e) {
        if (!stale()) fail(e);
        return undefined;
      }
    },
    [id, getAccessToken, fail],
  );

  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      void load(controller.signal);
      return () => controller.abort();
    }, [load]),
  );

  const retry = useCallback(() => {
    setFailure(undefined);
    void load();
  }, [load]);

  /**
   * Takes the server's answer to a decision without asking again (it carries no email or document,
   * so those stay). Anything still being loaded is older than this, and is ignored.
   */
  const decided = useCallback((answer: AdminApplication) => {
    latest.current++;
    setFailure(undefined);
    setLoaded(
      (current) =>
        current && {
          ...current,
          application: {
            ...current.application,
            ...answer,
            applicant: { ...current.application.applicant, ...answer.applicant },
            profileStatus: answer.status === "APPROVED" ? "APPROVED" : current.application.profileStatus,
          },
        },
    );
  }, []);

  return { loaded, failure, load, retry, decided, fail };
}
