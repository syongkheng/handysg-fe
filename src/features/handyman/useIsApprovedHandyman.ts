import { useHandymanApplications } from "./useHandymanApplications";

/** True once we know the signed-in customer has at least one approved trade. */
export function useIsApprovedHandyman(): boolean {
  const state = useHandymanApplications();
  return state.status === "done" && state.applications.some((a) => a.status === "APPROVED");
}
