import { useEffect } from "react";
import { ApiError } from "@/api/ApiError";
import { useHandymanApplications } from "@/features/handyman/useHandymanApplications";

/**
 * The server says this person may not act as a handyman (suspended, or an approval gone): ask for
 * their applications again, so the page and the tab bar catch up and say why.
 */
export function useRecheckAccess(error: unknown) {
  const { refresh } = useHandymanApplications();
  const refused = error instanceof ApiError && error.code === "handyman_not_approved";
  useEffect(() => {
    if (refused) void refresh();
  }, [refused, refresh]);
}
