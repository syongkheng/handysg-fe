import type { CustomerAction, CustomerJob } from "@/api/jobs";
import { badgeText, jobsNeedingYou, jobsTabLabel, needsCustomer, waitsOnCustomer } from "./needsYou";

const j = (actions: CustomerAction[] = [], unreadMessages = 0, status: CustomerJob["status"] = "ACCEPTED") => ({ actions, unreadMessages, status });

describe("what needs the customer", () => {
  it("answers are quotes, 'is it done?' and a new time; cancelling or editing is not waiting", () => {
    expect(waitsOnCustomer(j(["APPROVE_QUOTE"]))).toBe(true);
    expect(waitsOnCustomer(j(["CONFIRM_DONE", "NOT_DONE"]))).toBe(true);
    expect(waitsOnCustomer(j(["ACCEPT_TIME"]))).toBe(true);
    expect(waitsOnCustomer(j(["CANCEL", "EDIT", "RATE", "PROPOSE_TIME", "WITHDRAW_TIME"]))).toBe(false);
  });

  it("unread messages count too", () => {
    expect(needsCustomer(j([], 2))).toBe(true);
    expect(needsCustomer(j())).toBe(false);
  });

  it("unread messages on a finished job don't count: they can't be answered", () => {
    expect(needsCustomer(j([], 2, "COMPLETED"))).toBe(false);
    expect(needsCustomer(j([], 2, "CANCELLED"))).toBe(false);
    expect(jobsNeedingYou([j([], 4, "COMPLETED"), j([], 1, "CANCELLED"), j([], 1)])).toBe(1);
  });

  it("counts jobs, not messages", () => {
    expect(jobsNeedingYou([j(["APPROVE_QUOTE"], 5), j([], 3), j(), j(["CONFIRM_DONE"])])).toBe(3);
    expect(jobsNeedingYou([])).toBe(0);
  });
});

describe("badge wording", () => {
  it("names the Jobs tab with how many need you", () => {
    expect(jobsTabLabel(0)).toBe("Jobs");
    expect(jobsTabLabel(1)).toBe("Jobs, 1 needs you");
    expect(jobsTabLabel(2)).toBe("Jobs, 2 need you");
  });

  it("shows 99+ above 99", () => {
    expect(badgeText(3)).toBe("3");
    expect(badgeText(99)).toBe("99");
    expect(badgeText(100)).toBe("99+");
  });
});

describe("offers to review", () => {
  const open = (offerCount?: number | null) => ({ actions: ["EDIT", "CANCEL"] as CustomerAction[], unreadMessages: 0, status: "OPEN" as const, offerCount });

  it("an open job with offers needs the customer; with none, or no count, it doesn't", () => {
    expect(waitsOnCustomer(open(2))).toBe(true);
    expect(needsCustomer(open(1))).toBe(true);
    expect(needsCustomer(open(0))).toBe(false);
    expect(needsCustomer(open())).toBe(false);
    expect(needsCustomer(open(null))).toBe(false);
  });

  it("only while open, and the badge counts the job once", () => {
    expect(waitsOnCustomer({ actions: [], status: "CANCELLED", offerCount: 2 })).toBe(false);
    expect(jobsNeedingYou([{ ...open(3), unreadMessages: 4 }, open(0)])).toBe(1);
  });
});
