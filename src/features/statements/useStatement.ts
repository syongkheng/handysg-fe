import { useCallback, useEffect, useState } from "react";
import { statementsApi, type Statement, type StatementSide } from "@/api/statements";
import { useSessionActions } from "@/auth/SessionProvider";
import { authErrorMessage } from "@/features/auth/authErrors";
import { ApiError } from "@/api/ApiError";

export type StatementState = { status: "loading" } | { status: "done"; statement: Statement } | { status: "missing" } | { status: "error"; message: string };

/** One statement. A 404 is "isn't available" and nothing more (not yours, no approved quote, or the feature is off). */
export function useStatement(side: StatementSide, jobId: string): { state: StatementState; reload: () => void; replace: (s: Statement) => void } {
  const { getAccessToken } = useSessionActions();
  const [state, setState] = useState<StatementState>({ status: "loading" });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    statementsApi
      .get(side, jobId, getAccessToken(), controller.signal)
      .then((statement) => setState({ status: "done", statement }))
      .catch((e) => {
        if (controller.signal.aborted) return;
        if (e instanceof ApiError && e.httpStatus === 404) return setState({ status: "missing" });
        setState((prev) => (prev.status === "done" ? prev : { status: "error", message: authErrorMessage(e) }));
      });
    return () => controller.abort();
  }, [side, jobId, getAccessToken, tick]);

  const reload = useCallback(() => {
    setState((prev) => (prev.status === "done" ? prev : { status: "loading" }));
    setTick((n) => n + 1);
  }, []);
  const replace = useCallback((statement: Statement) => setState({ status: "done", statement }), []);
  return { state, reload, replace };
}
