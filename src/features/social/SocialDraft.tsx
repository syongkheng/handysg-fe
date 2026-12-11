import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { SocialProvider } from "@/api/social";

/**
 * What a "needs sign-up" answer left for the next screens: the one-use sign-up token and whether the
 * email has to be asked for. Memory only, gone when the log-in flow closes. Never the provider's token.
 */
export interface SocialDraft {
  provider: SocialProvider;
  signupToken: string;
  emailRequired: boolean;
}

interface Ctx {
  draft: SocialDraft | null;
  set: (d: SocialDraft | null) => void;
}

const SocialDraftContext = createContext<Ctx | null>(null);

export function SocialDraftProvider({ children }: { children: ReactNode }) {
  const [draft, set] = useState<SocialDraft | null>(null);
  const value = useMemo<Ctx>(() => ({ draft, set }), [draft]);
  return <SocialDraftContext.Provider value={value}>{children}</SocialDraftContext.Provider>;
}

export function useSocialDraft(): Ctx {
  const ctx = useContext(SocialDraftContext);
  if (!ctx) throw new Error("useSocialDraft must be used inside the (auth) layout"); // i18n-ok
  return ctx;
}
