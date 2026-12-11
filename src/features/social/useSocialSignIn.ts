import { useCallback, useRef, useState } from "react";
import { socialApi, type SocialProvider, type SocialToken } from "@/api/social";
import { nativeAppleToken } from "./nativeApple";
import { nativeGoogleToken } from "./nativeGoogle";

/**
 * Starts one Google or Apple sign-in on this device (native sheets; the web Google button has its own
 * component). `start()` asks the API for a one-use nonce, puts it in the provider's request, and resolves
 * to the ID token with that nonce, or to null when the person closes the sheet. It throws SocialError
 * (can't run here / failed) or ApiError (the nonce call failed): show `socialErrorMessage`. The token is
 * held only by the caller for the one API call it is for, and is never logged or stored.
 */
export function useSocialSignIn(provider: SocialProvider) {
  const [busy, setBusy] = useState(false);
  const running = useRef(false);

  const start = useCallback(async (): Promise<SocialToken | null> => {
    if (running.current) return null;
    running.current = true;
    setBusy(true);
    try {
      const { nonce } = await socialApi.nonce();
      const idToken = provider === "google" ? await nativeGoogleToken(nonce) : await nativeAppleToken(nonce);
      return idToken ? { provider, idToken, nonce } : null;
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, [provider]);

  return { start, busy };
}
