import { usePathname } from "expo-router";
import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { usePolling } from "@/hooks/usePolling";
import { handymanAccess, type HandymanAccess } from "./access";
import { useHandymanApplications } from "./useHandymanApplications";

/** How often to ask while an application is waiting for review. */
export const PENDING_POLL_MS = 30_000;

/**
 * What the signed-in customer's applications let them do, for the tab bar, which stays on screen:
 * staff approve elsewhere, so until they have Work (approved or lapsed) this asks again on every
 * change of page, on coming back to the app, and every so often while an application is pending.
 * "none" until the applications are known.
 */
export function useHandymanAccess(): { access: HandymanAccess; recheck: () => Promise<void> } {
  const state = useHandymanApplications();
  const access = state.status === "done" ? handymanAccess(state.applications) : "none";
  const approved = access === "approved" || access === "lapsed";
  const pending = state.status === "done" && state.applications.some((a) => a.status === "PENDING");
  const { refresh } = state;

  const pathname = usePathname();
  const seen = useRef(pathname);
  useEffect(() => {
    if (seen.current === pathname) return;
    seen.current = pathname;
    if (!approved) void refresh();
  }, [pathname, approved, refresh]);

  useEffect(() => {
    if (approved) return;
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active") void refresh();
    });
    return () => subscription.remove();
  }, [approved, refresh]);

  // An admin approving the application sends no signal: keep the normal rate.
  usePolling(refresh, pending && !approved ? PENDING_POLL_MS : undefined, { steady: true });

  return { access, recheck: refresh };
}

/**
 * True once we know the signed-in customer has Work to see: an approved trade, or an expired one
 * (they may still hold jobs), and no suspension.
 */
export function useIsApprovedHandyman(): boolean {
  const { access } = useHandymanAccess();
  return access === "approved" || access === "lapsed";
}
