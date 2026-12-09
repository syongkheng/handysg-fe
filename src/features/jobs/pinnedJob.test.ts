import type { HandymanJob } from "@/api/handymanJobs";
import type { CustomerAction, CustomerJob, JobStatus } from "@/api/jobs";
import { customerJob, handymanJob } from "@/test/jobFixtures";
import { cardPill, handymanNext, handymanPanelPill, handymanRank, isPinnable, panelLabel, pickPanel, pickPinned } from "./pinnedJob";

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

describe("the handyman's panel", () => {
  const mine = (id: string, over: Partial<HandymanJob> = {}): HandymanJob => ({ ...handymanJob({ status: "ACCEPTED" }), id, ...over });

  it("ranks an answer due, then travelling or under way, then a move to make, then waiting", () => {
    expect(handymanRank(mine("a", { actions: ["ACCEPT_TIME", "SEND_QUOTE"] }))).toBe(0);
    expect(handymanRank(mine("a", { visitStatus: "ON_THE_WAY", actions: ["ARRIVED"] }))).toBe(1);
    expect(handymanRank(mine("a", { status: "IN_PROGRESS", actions: ["DONE"] }))).toBe(1);
    expect(handymanRank(mine("a", { actions: ["SEND_QUOTE", "ON_THE_WAY"] }))).toBe(2);
    expect(handymanRank(mine("a", { status: "QUOTED", actions: ["RELEASE"] }))).toBe(3);
    expect(handymanRank(mine("a", { status: "DONE", actions: [] }))).toBe(3);
  });

  it("picks by rank, then the latest change, and counts the other active jobs only", () => {
    const jobs = [
      mine("quote", { statusChangedAt: at(12) }),
      mine("work", { status: "IN_PROGRESS", actions: ["DONE"], statusChangedAt: at(8) }),
      mine("wait", { status: "QUOTED", actions: [], statusChangedAt: at(13) }),
      mine("old", { status: "COMPLETED", actions: [] }),
      mine("open", { status: "OPEN", actions: [] }),
    ];
    const panel = pickPanel([], jobs);
    expect(panel?.pick).toMatchObject({ side: "HANDYMAN", job: { id: "work" } });
    expect(panel?.more).toBe(2);
    expect(pickPanel([], jobs.slice(0, 1).concat(jobs.slice(2, 3)))?.pick.job.id).toBe("quote");
    expect(pickPanel([], [jobs[3], jobs[4]])).toBeUndefined();
    expect(pickPanel([], [])).toBeUndefined();
  });

  it("is a warning only when a new time waits for the handyman", () => {
    expect(pickPanel([], [mine("a", { actions: ["ACCEPT_TIME"] })])?.mustAct).toBe(true);
    expect(pickPanel([], [mine("a")])?.mustAct).toBe(false);
    expect(handymanPanelPill(mine("a", { actions: ["ACCEPT_TIME"] }))).toMatchObject({ label: "New time to answer", tone: "warning" });
    expect(handymanPanelPill(mine("a", { status: "DONE" }))).toMatchObject({ label: "Awaiting confirmation" });
  });

  it("says what to do next in plain words, with no address, customer or phone", () => {
    expect(handymanNext(mine("a"))).toBe("Send your quote when you know the cost");
    expect(handymanNext(mine("a", { status: "CONFIRMED" }))).toBe("Set off when it’s time");
    expect(handymanNext(mine("a", { status: "QUOTED" }))).toBe("Waiting for the customer to approve your quote");
    expect(handymanNext(mine("a", { status: "DONE" }))).toBe("Waiting for the customer to confirm");
    for (const status of ["ACCEPTED", "QUOTED", "CONFIRMED", "IN_PROGRESS", "DONE"] as const) {
      expect(handymanNext(mine("a", { status }))).not.toMatch(/tan_ah_kow|\d{6}|ANG MO KIO/i);
    }
  });
});

describe("one panel across both roles", () => {
  const booking = (over: Partial<CustomerJob> = {}) => job("c", over);
  const working = (over: Partial<HandymanJob> = {}): HandymanJob => ({ ...handymanJob({ status: "ACCEPTED" }), id: "h", ...over });

  it("the lower rank wins, and a tie goes to the customer's booking", () => {
    expect(pickPanel([booking()], [working({ status: "IN_PROGRESS", actions: ["DONE"] })])?.pick.side).toBe("HANDYMAN");
    expect(pickPanel([booking({ status: "QUOTED", actions: ["APPROVE_QUOTE"] })], [working({ status: "IN_PROGRESS", actions: ["DONE"] })])?.pick.side).toBe("CUSTOMER");
    expect(pickPanel([booking({ visitStatus: "ON_THE_WAY" })], [working({ visitStatus: "ON_THE_WAY", actions: ["ARRIVED"] })])?.pick.side).toBe("CUSTOMER");
    expect(pickPanel([booking()], [working({ actions: ["ACCEPT_TIME"] })])?.pick.side).toBe("HANDYMAN");
  });

  it("uses the side that has a job when only one does", () => {
    expect(pickPanel([booking()], [])?.pick.side).toBe("CUSTOMER");
    expect(pickPanel([], [working()])?.pick.side).toBe("HANDYMAN");
    expect(pickPanel([booking({ status: "OPEN" })], [working()])?.pick.side).toBe("HANDYMAN");
  });

  it("labels the role, and says which job when both have one", () => {
    expect(panelLabel("CUSTOMER", false)).toBe("Active job");
    expect(panelLabel("HANDYMAN", false)).toBe("Your job in progress");
    expect(panelLabel("CUSTOMER", true)).toBe("Your booking");
    expect(panelLabel("HANDYMAN", true)).toBe("Your job");
    expect(pickPanel([booking()], [working()])?.both).toBe(true);
    expect(pickPanel([booking({ status: "OPEN" })], [working()])?.both).toBe(false);
  });
});
