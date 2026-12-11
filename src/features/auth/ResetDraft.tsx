import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

/**
 * Where a forgotten-password reset has got to, shared by its three pages (username, code, new
 * password). Memory only: the code's id and the reset token are secrets, so they never go in the
 * URL, storage or logs, and are gone when the flow closes.
 */
export interface ResetDraft {
  username: string;
  /** From asking for a code; needed to check it. */
  challengeId?: string;
  /** From a correct code; needed to set the password. One use, 10 minutes. */
  resetToken?: string;
  /** The code was asked for less than a minute ago, so none was sent again. */
  earlier: boolean;
}

const EMPTY: ResetDraft = { username: "", earlier: false };

interface DraftContext {
  draft: ResetDraft;
  update: (patch: Partial<ResetDraft>) => void;
  clear: () => void;
}

const Ctx = createContext<DraftContext | null>(null);

export function ResetDraftProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<ResetDraft>(EMPTY);
  const value = useMemo<DraftContext>(
    () => ({
      draft,
      update: (patch) => setDraft((d) => ({ ...d, ...patch })),
      clear: () => setDraft(EMPTY),
    }),
    [draft],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useResetDraft(): DraftContext {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useResetDraft must be used inside the (auth) layout"); // i18n-ok
  return ctx;
}

/** The three pages, for the progress bar in the App bar. */
export const RESET_STEPS = 3;
