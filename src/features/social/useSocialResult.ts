import { useRouter } from "expo-router";
import { useCallback } from "react";
import type { SocialProvider, SocialResult } from "@/api/social";
import { useSessionActions } from "@/auth/SessionProvider";
import { useCloseAuthFlow } from "@/features/auth/useCloseAuthFlow";
import { useRegisterDraft } from "@/features/auth/RegisterDraft";
import { useSocialDraft } from "./SocialDraft";

/**
 * Acts on what a social log-in, sign-up or link step answered, the same way for all of them:
 * signed in → keep the tokens like a password log-in and close the flow; verify_email → the code page;
 * needs_signup → the choose-a-username page. `fromSignUp` marks a brand-new account, which goes on to the address step.
 */
export function useSocialResult() {
  const router = useRouter();
  const close = useCloseAuthFlow();
  const { signIn } = useSessionActions();
  const { reset } = useRegisterDraft();
  const { set } = useSocialDraft();

  return useCallback(
    async (result: SocialResult, provider: SocialProvider, fromSignUp = false) => {
      if (result.status === "signed_in") {
        set(null);
        await signIn(result);
        reset();
        // An account to give its date of birth (or locked): the root layout swaps this modal for that page.
        if (result.user.ageStatus !== "OK") return;
        if (fromSignUp) router.replace({ pathname: "/register/address", params: { flow: "register" } });
        else close();
      } else if (result.status === "verify_email") {
        router.push({
          pathname: "/verify",
          params: { challengeId: result.challengeId, sentTo: result.sentTo, purpose: result.purpose, ...(fromSignUp ? { flow: "social" } : {}) },
        });
      } else {
        set({ provider, signupToken: result.signupToken, emailRequired: result.emailRequired });
        router.push("/social/signup");
      }
    },
    [router, close, signIn, reset, set],
  );
}
