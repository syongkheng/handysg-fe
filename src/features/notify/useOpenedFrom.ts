import { useLocalSearchParams, type Href } from "expo-router";

/** Added to a job page opened from the notifications list. */
export const FROM_NOTIFICATIONS = "notifications";

/** A page's App bar breadcrumb: its usual parent, or Notifications when it was opened from there. */
export function useOpenedFrom(parent: string, fallbackHref: Href): { parent: string; fallbackHref: Href } {
  const { from } = useLocalSearchParams<{ from?: string }>();
  return from === FROM_NOTIFICATIONS ? { parent: "Notifications", fallbackHref: "/notifications" } : { parent, fallbackHref };
}
