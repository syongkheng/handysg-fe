import type { CustomerAction, CustomerJob, JobStatus } from "@/api/jobs";
import { customerJob } from "@/test/jobFixtures";
import { cardPill, isPinnable, pickPinned } from "./pinnedJob";

const job = (id: string, over: Partial<CustomerJob> = {}): CustomerJob => ({ ...customerJob({ status: "ACCEPTED" }), id, ...over });
const at = (h: number) => `2026-12-09T${String(h).padStart(2, "0")}:00:00+08:00`;

describe("which jobs can be pinned", () => {
  it.each<[JobStatus, boolean]>([
    ["OPEN", false],
    ["ACCEPTED", true],
    ["QUOTED", true],
    ["CONFIRMED", true],
    ["IN_PROGRESS", true],
    ["DONE", true],
    ["COMPLETED", false],
    ["CANCELLED", false],
  ])("%s -> %s", (status, pinnable) => {
    expect(isPinnable({ status })).toBe(pinnable);
  });

  it("is nothing for no jobs or only open, finished and cancelled ones", () => {
    expect(pickPinned([])).toBeUndefined();
    expect(pickPinned([job("a", { status: "OPEN" }), job("b", { status: "COMPLETED" }), job("c", { status: "CANCELLED" })])).toBeUndefined();
  });
});

describe("which job is pinned", () => {
  it("one that waits on the customer's answer comes first, whatever it is", () => {
    for (const action of ["APPROVE_QUOTE", "CONFIRM_DONE", "ACCEPT_TIME"] as CustomerAction[]) {
      const waiting = job("wait", { status: "QUOTED", actions: [action], statusChangedAt: at(8) });
      const travelling = job("go", { visitStatus: "ON_THE_WAY", statusChangedAt: at(11) });
      const working = job("work", { status: "IN_PROGRESS", statusChangedAt: at(12) });
      expect(pickPinned([working, travelling, waiting])?.job.id).toBe("wait");
    }
  });

  it("then a handyman on the way or arrived, then work in progress, then the latest change", () => {
    const travelling = job("go", { visitStatus: "ON_THE_WAY", statusChangedAt: at(8) });
    const arrived = job("here", { status: "CONFIRMED", visitStatus: "ARRIVED", statusChangedAt: at(7) });
    const working = job("work", { status: "IN_PROGRESS", statusChangedAt: at(12) });
    const plain = job("plain", { status: "CONFIRMED", statusChangedAt: at(13) });
    expect(pickPinned([plain, working, arrived, travelling])?.job.id).toBe("go");
    expect(pickPinned([plain, working, arrived])?.job.id).toBe("here");
    expect(pickPinned([plain, working])?.job.id).toBe("work");
    expect(pickPinned([plain, job("older", { statusChangedAt: at(9) })])?.job.id).toBe("plain");
  });

  it("counts the other active jobs, not finished ones", () => {
    const jobs = [job("a"), job("b", { status: "QUOTED" }), job("c", { status: "COMPLETED" }), job("d", { status: "OPEN" })];
    expect(pickPinned(jobs)?.more).toBe(1);
    expect(pickPinned([job("a")])?.more).toBe(0);
  });
});

describe("the card's pill", () => {
  it("is the job's own pill", () => {
    expect(cardPill(job("a", { visitStatus: "ON_THE_WAY" }))).toMatchObject({ label: "On the way", tone: "info" });
    expect(cardPill(job("a", { status: "QUOTED", actions: ["APPROVE_QUOTE"] }))).toMatchObject({ label: "Quote to approve", tone: "warning" });
  });

  it("says a new time is waiting when that is what needs an answer", () => {
    expect(cardPill(job("a", { actions: ["ACCEPT_TIME", "DECLINE_TIME"] }))).toMatchObject({ label: "New time to answer", tone: "warning" });
  });
});
