import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { adminApi, adminErrorMessage, isAccessRefused, type AdminApplication } from "@/api/admin";
import type { LicenceStatus } from "@/api/handyman";
import { useSessionActions } from "@/auth/SessionProvider";

export type AdminApplicationsState =
  | { status: "loading" }
  | { status: "done"; applications: AdminApplication[] }
  | { status: "error"; message: string }
  /** The server refused: nothing is kept, and nothing is asked for again while this lasts. */
  | { status: "refused"; message: string };

type Result = { filter: LicenceStatus } & ({ applications: AdminApplication[] } | { error: string });

/**
 * The applications with one status. Loads when the screen comes into focus and when the filter
 * changes, and at no other time (every load is recorded in the audit log). The list is held only by
 * the screen showing it, and an answer to a request that has been left behind is ignored.
 */
export function useAdminApplications(filter: LicenceStatus): AdminApplicationsState & { reload: () => void } {
  const { getAccessToken } = useSessionActions();
  const [result, setResult] = useState<Result>();
  const [refusal, setRefusal] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const refused = refusal !== undefined;

  useFocusEffect(
    useCallback(() => {
      if (refused) return;
      const controller = new AbortController();
      adminApi
        .applications(filter, getAccessToken(), controller.signal)
        .then((applications) => {
          if (!controller.signal.aborted) setResult({ filter, applications });
        })
        .catch((e) => {
          if (controller.signal.aborted) return;
          if (isAccessRefused(e)) {
            setResult(undefined);
            setRefusal(adminErrorMessage(e));
          } else setResult({ filter, error: adminErrorMessage(e) });
        });
      return () => controller.abort();
    }, [filter, attempt, refused, getAccessToken]), // eslint-disable-line react-hooks/exhaustive-deps
  );

  const reload = useCallback(() => {
    setResult(undefined);
    setAttempt((a) => a + 1);
  }, []);

  if (refusal !== undefined) return { status: "refused", message: refusal, reload };
  // An answer for another filter is never shown under this one.
  if (!result || result.filter !== filter) return { status: "loading", reload };
  if ("error" in result) return { status: "error", message: result.error, reload };
  return { status: "done", applications: result.applications, reload };
}
