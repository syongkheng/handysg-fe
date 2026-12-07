import type { LicenceStatus } from "@/api/handyman";
import { FilterChips } from "@/components";

export const STATUS_FILTERS: { value: LicenceStatus; label: string }[] = [
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "EXPIRED", label: "Expired" },
];

/** The admin list's filter: one status at a time. */
export function StatusFilter({ value, onChange }: { value: LicenceStatus; onChange: (status: LicenceStatus) => void }) {
  return <FilterChips label="Application status" options={STATUS_FILTERS} value={value} onChange={onChange} />;
}
