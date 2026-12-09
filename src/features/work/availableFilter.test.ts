import { availableJob } from "@/test/jobFixtures";
import { sgDate } from "@/features/jobs/jobFormat";
import { filterAvailable } from "./availableFilter";

const now = new Date("2026-12-09T03:00:00Z");
const today = sgDate(0, now);
const jobs = [
  availableJob({ id: "urgent", urgency: "URGENT", scheduledDate: null, timeSlot: null }),
  availableJob({ id: "today", scheduledDate: today }),
  availableJob({ id: "later", scheduledDate: sgDate(3, now) }),
];

describe("filtering open jobs", () => {
  it("All keeps every job in the server's order", () => {
    expect(filterAvailable(jobs, "ALL", now).map((j) => j.id)).toEqual(["urgent", "today", "later"]);
  });
  it("Urgent keeps only urgent jobs", () => {
    expect(filterAvailable(jobs, "URGENT", now).map((j) => j.id)).toEqual(["urgent"]);
  });
  it("Today keeps urgent jobs and ones booked for today (Singapore's date)", () => {
    expect(filterAvailable(jobs, "TODAY", now).map((j) => j.id)).toEqual(["urgent", "today"]);
  });
  it("can be empty", () => {
    expect(filterAvailable([jobs[2]], "TODAY", now)).toEqual([]);
  });
});
