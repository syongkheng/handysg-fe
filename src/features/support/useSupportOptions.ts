import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { supportApi, type SupportOptions } from "@/api/support";
import { useSession, useSessionActions } from "@/auth/SessionProvider";

/** The last answer for one account, in memory only, so a row or link doesn't pop in on every focus. Dropped on sign-out and for any other account. */
const cache: { value?: { userId: string; options: SupportOptions | null } } = {};
export const forgetSupport = () => {
  cache.value = undefined;
};

/**
 * Whether support exists, and how to word it: `GET /support/options`. `null` = off (404, an error, or an older server), so
 * nothing shows; `undefined` = not known yet. Never shows an error. Guests make no request.
 */
export function useSupportOptions(): SupportOptions | null | undefined {
  const session = useSession();
  const userId = session.status === "signedIn" ? session.user.publicId : undefined;
  const { getAccessToken } = useSessionActions();
  const [held, setHeld] = useState<{ userId: string; options: SupportOptions | null }>();
  useEffect(() => {
    if (!userId) forgetSupport();
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      const controller = new AbortController();
      supportApi
        .options(getAccessToken(), controller.signal)
        .then((options) => {
          // A server that sends something that isn't the options is treated as off.
          const ok = options && Array.isArray(options.categories) ? options : null;
          cache.value = { userId, options: ok };
          setHeld({ userId, options: ok });
        })
        .catch(() => {
          if (controller.signal.aborted) return;
          // A failed refresh keeps what was known; with nothing known it is off.
          if (cache.value?.userId !== userId) setHeld({ userId, options: null });
        });
      return () => controller.abort();
    }, [userId, getAccessToken]),
  );

  if (!userId) return null;
  if (held?.userId === userId) return held.options;
  return cache.value?.userId === userId ? cache.value.options : undefined;
}

/** True only once the server has said support is on. */
export const useSupportOn = (): boolean => !!useSupportOptions();
