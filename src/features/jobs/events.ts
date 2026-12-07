import type { JobEvent, JobEventType } from "@/api/jobs";

/** The most recent event of any of these types; the history is oldest first. */
export function lastEvent(events: readonly JobEvent[], ...types: JobEventType[]): JobEvent | undefined {
  for (let i = events.length - 1; i >= 0; i--) if (types.includes(events[i].type)) return events[i];
  return undefined;
}
