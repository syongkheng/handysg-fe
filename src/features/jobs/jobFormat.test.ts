import type { SgAddress } from "@/api/auth";
import type { JobStatus, VisitStatus } from "@/api/jobs";
import type { TradeId } from "@/features/home/trades";
import { quote } from "@/test/jobFixtures";
import {
  cancellationMessage,
  dayChip,
  dayLabel,
  etaText,
  expiryLine,
  formatExpiry,
  postedAgo,
  formatAddress,
  formatDate,
  formatFee,
  formatPostedAt,
  formatWhen,
  handymanName,
  isFinished,
  JOB_STEPS,
  jobStageLabel,
  jobStatusPill,
  jobStatusTime,
  jobStepIndex,
  jobTitle,
  jobWaitingFor,
  sgDate,
  TIME_SLOT_LABELS,
  tradeName,
  whenLabel,
  type JobProgress,
} from "./jobFormat";

// Monday 23 Nov 2026, 10:00 in Singapore (02:00 UTC).
const NOW = new Date("2026-11-23T02:00:00Z");

describe("sgDate", () => {
  it("returns Singapore's calendar date, not UTC's", () => {
    // 20:00 UTC on the 22nd is already 04:00 on the 23rd in Singapore.
    expect(sgDate(0, new Date("2026-11-22T20:00:00Z"))).toBe("2026-11-23");
    // 15:59 UTC is 23:59 Singapore, still the same day.
    expect(sgDate(0, new Date("2026-11-22T15:59:00Z"))).toBe("2026-11-22");
    expect(sgDate(0, new Date("2026-11-22T16:00:00Z"))).toBe("2026-11-23");
  });

  it("adds days, across month and year ends", () => {
    expect(sgDate(1, NOW)).toBe("2026-11-24");
    expect(sgDate(8, NOW)).toBe("2026-12-01");
    expect(sgDate(1, new Date("2026-12-31T02:00:00Z"))).toBe("2027-01-01");
    expect(sgDate(-1, NOW)).toBe("2026-11-22");
  });
});

describe("dayLabel and dayChip", () => {
  it("says Today and Tomorrow for the next two Singapore days", () => {
    expect(dayLabel("2026-11-23", NOW)).toBe("Today");
    expect(dayLabel("2026-11-24", NOW)).toBe("Tomorrow");
    expect(dayChip("2026-11-23", NOW)).toEqual({ weekday: "Today", day: "23 Nov" });
    expect(dayChip("2026-11-24", NOW)).toEqual({ weekday: "Tomorrow", day: "24 Nov" });
  });

  it("uses the weekday and short date for other days", () => {
    expect(dayLabel("2026-11-26", NOW)).toBe("Thu 26 Nov");
    expect(dayLabel("2027-01-01", NOW)).toBe("Fri 1 Jan");
    expect(dayChip("2026-11-26", NOW)).toEqual({ weekday: "Thu", day: "26 Nov" });
    expect(dayChip("2026-11-22", NOW)).toEqual({ weekday: "Sun", day: "22 Nov" });
  });
});

describe("formatPostedAt", () => {
  it.each([
    ["2026-11-22T11:48:07.749+08:00", "22 Nov 2026, 11:48am"],
    ["2026-11-22T00:05:00+08:00", "22 Nov 2026, 12:05am"],
    ["2026-11-22T12:00:00+08:00", "22 Nov 2026, 12:00pm"],
    ["2026-01-02T23:59:00+08:00", "2 Jan 2026, 11:59pm"],
  ])("%s → %s (as given, in Singapore time)", (iso, expected) => {
    expect(formatPostedAt(iso)).toBe(expected);
  });

  it("returns anything it can't parse unchanged", () => {
    expect(formatPostedAt("yesterday")).toBe("yesterday");
  });
});

describe("job timeline", () => {
  it("has four steps", () => {
    expect(JOB_STEPS).toEqual(["Posted", "Accepted", "Quote approved", "Done"]);
  });

  it.each<[JobStatus, number]>([
    ["OPEN", 0],
    ["CANCELLED", 0],
    ["ACCEPTED", 1],
    ["QUOTED", 1],
    ["CONFIRMED", 2],
    ["IN_PROGRESS", 2],
    ["DONE", 2],
    ["COMPLETED", 3],
  ])("%s is at step %i", (status, index) => {
    expect(jobStepIndex({ status, approvedQuote: null })).toBe(index);
  });
});

describe("formatFee", () => {
  it.each([
    [100, "S$1.00"],
    [3050, "S$30.50"],
    [0, "S$0.00"],
    [5, "S$0.05"],
    [99999, "S$999.99"],
    [123456, "S$1,234.56"],
    [1000000, "S$10,000.00"],
    [123456789, "S$1,234,567.89"],
  ])("%i cents → %s", (cents, expected) => {
    expect(formatFee(cents)).toBe(expected);
  });
});

describe("tradeName", () => {
  it("names each trade", () => {
    expect(tradeName("PLUMBER")).toBe("Plumber");
    expect(tradeName("ELECTRICIAN")).toBe("Electrician");
    expect(tradeName("LOCKSMITH")).toBe("Locksmith");
  });
});

describe("whenLabel", () => {
  it("says 'Urgent · now' for urgent jobs, whatever else is set", () => {
    expect(whenLabel({ urgency: "URGENT", scheduledDate: "2026-11-24", timeSlot: "MORNING" }, NOW)).toBe("Urgent · now");
  });

  it("joins the day and the time window", () => {
    expect(whenLabel({ urgency: "SCHEDULED", scheduledDate: "2026-11-24", timeSlot: "MORNING" }, NOW)).toBe("Tomorrow, 9am – 12pm");
    expect(whenLabel({ urgency: "SCHEDULED", scheduledDate: "2026-11-23", timeSlot: "EVENING" }, NOW)).toBe("Today, 3pm – 6pm");
    expect(whenLabel({ urgency: "SCHEDULED", scheduledDate: "2026-11-26", timeSlot: "AFTERNOON" }, NOW)).toBe("Thu 26 Nov, 12pm – 3pm");
  });

  it("copes with a missing day or window", () => {
    expect(whenLabel({ urgency: "SCHEDULED", scheduledDate: null, timeSlot: null }, NOW)).toBe("Scheduled");
    expect(whenLabel({ urgency: "SCHEDULED", scheduledDate: "2026-11-26", timeSlot: null }, NOW)).toBe("Thu 26 Nov");
    expect(whenLabel({ urgency: "SCHEDULED", scheduledDate: null, timeSlot: "MORNING" }, NOW)).toBe("Scheduled, 9am – 12pm");
  });

  it("uses the same window labels as the backend", () => {
    expect(TIME_SLOT_LABELS).toEqual({ MORNING: "9am – 12pm", AFTERNOON: "12pm – 3pm", EVENING: "3pm – 6pm" });
  });
});

describe("jobTitle", () => {
  it("uses the first line, trimmed", () => {
    expect(jobTitle("  Leaking pipe.  \nIt drips all day.")).toBe("Leaking pipe.");
  });

  it("keeps a line of exactly max characters, and shortens a longer one with an ellipsis", () => {
    const sixty = "a".repeat(60);
    expect(jobTitle(sixty)).toBe(sixty);
    const long = `${"a".repeat(55)} bbbbbbbbbb`;
    const title = jobTitle(long);
    expect(title.endsWith("…")).toBe(true);
    expect(title.length).toBeLessThanOrEqual(60);
    expect(jobTitle("The tap in the kitchen", 10)).toBe("The tap i…");
    expect(jobTitle("The tap  in the kitchen", 9)).toBe("The tap…");
  });
});

describe("formatAddress", () => {
  const base: SgAddress = { postalCode: "560406", line1: "406 ANG MO KIO AVENUE 10" };

  it("adds #floor-unit when both are set", () => {
    expect(formatAddress({ ...base, floor: "05", unit: "123" })).toBe("406 ANG MO KIO AVENUE 10, #05-123");
  });

  it("is just line 1 for landed property, or when only one of floor/unit is set", () => {
    expect(formatAddress({ ...base, landed: true })).toBe("406 ANG MO KIO AVENUE 10");
    expect(formatAddress({ ...base, floor: "05" })).toBe("406 ANG MO KIO AVENUE 10");
    expect(formatAddress({ ...base, unit: "123" })).toBe("406 ANG MO KIO AVENUE 10");
  });

  it("never includes line 2 or the postal code", () => {
    expect(formatAddress({ ...base, line2: "AMK Hub" })).toBe("406 ANG MO KIO AVENUE 10");
  });
});

const pill = (status: JobStatus, trade: TradeId = "PLUMBER", over: Partial<JobProgress> = {}, side?: "HANDYMAN") =>
  jobStatusPill({ status, trade, visitStatus: "NONE", cancellation: null, ...over }, side);
const waiting = (status: JobStatus, trade: TradeId, visitStatus: VisitStatus = "NONE", side?: "HANDYMAN") => jobWaitingFor({ status, trade, visitStatus }, side);

describe("jobStatusPill", () => {
  it("says who it's finding while open, per trade", () => {
    expect(pill("OPEN", "PLUMBER")).toMatchObject({ label: "Finding a plumber", tone: "info" });
    expect(pill("OPEN", "ELECTRICIAN")).toMatchObject({ label: "Finding an electrician", tone: "info" });
    expect(pill("OPEN", "LOCKSMITH")).toMatchObject({ label: "Finding a locksmith", tone: "info" });
  });

  it.each<[JobStatus, string, string]>([
    ["ACCEPTED", "Accepted", "info"],
    ["QUOTED", "Quote to approve", "warning"],
    ["CONFIRMED", "Quote approved", "info"],
    ["IN_PROGRESS", "In progress", "info"],
    ["DONE", "Confirm it’s done", "warning"],
    ["COMPLETED", "Done", "success"],
    ["CANCELLED", "Cancelled", "neutral"],
  ])("%s → %s (%s)", (status, label, tone) => {
    expect(pill(status)).toMatchObject({ label, tone });
  });
});

describe("formatWhen", () => {
  it.each([
    ["2026-11-23T13:05:00+08:00", "today, 1:05pm"],
    ["2026-11-23T00:05:00+08:00", "today, 12:05am"],
    ["2026-11-23T12:00:00.000+08:00", "today, 12:00pm"],
    ["2026-11-22T09:30:00+08:00", "yesterday, 9:30am"],
    ["2026-11-22T23:59:00+08:00", "yesterday, 11:59pm"],
    ["2026-11-21T11:48:07.749+08:00", "21 Nov, 11:48am"],
    ["2026-01-02T08:00:00+08:00", "2 Jan, 8:00am"],
    ["2025-11-22T11:48:00+08:00", "22 Nov 2025, 11:48am"],
  ])("%s → %s (Singapore time, now = Mon 23 Nov 2026 10:00)", (iso, expected) => {
    expect(formatWhen(iso, NOW)).toBe(expected);
  });

  it("uses Singapore's today, not UTC's", () => {
    // 20:00 UTC on the 22nd is 04:00 on the 23rd in Singapore.
    const lateUtc = new Date("2026-11-22T20:00:00Z");
    expect(formatWhen("2026-11-23T03:00:00+08:00", lateUtc)).toBe("today, 3:00am");
    expect(formatWhen("2026-11-22T22:00:00+08:00", lateUtc)).toBe("yesterday, 10:00pm");
  });

  it("handles yesterday across a year end, and shows the year for last year's dates", () => {
    const newYear = new Date("2027-01-01T02:00:00Z"); // 1 Jan 2027, 10:00 in Singapore
    expect(formatWhen("2026-12-31T23:00:00+08:00", newYear)).toBe("yesterday, 11:00pm");
    expect(formatWhen("2026-12-30T15:30:00+08:00", newYear)).toBe("30 Dec 2026, 3:30pm");
    expect(formatWhen("2027-01-01T09:15:00+08:00", newYear)).toBe("today, 9:15am");
  });

  it("returns anything it can't parse unchanged", () => {
    expect(formatWhen("not a date", NOW)).toBe("not a date");
    expect(formatWhen("", NOW)).toBe("");
  });
});

describe("jobStatusTime", () => {
  it.each<[JobStatus, string]>([
    ["OPEN", "Since today, 9:05am"],
    ["ACCEPTED", "Since today, 9:05am"],
    ["QUOTED", "Since today, 9:05am"],
    ["IN_PROGRESS", "Since today, 9:05am"],
    ["COMPLETED", "Done today, 9:05am"],
    ["CANCELLED", "Cancelled today, 9:05am"],
  ])("%s → %s", (status, expected) => {
    expect(jobStatusTime({ status, statusChangedAt: "2026-11-23T09:05:00+08:00" }, NOW)).toBe(expected);
  });

  it("uses statusChangedAt with the same date rules as formatWhen", () => {
    expect(jobStatusTime({ status: "CANCELLED", statusChangedAt: "2026-11-20T11:48:00+08:00" }, NOW)).toBe("Cancelled 20 Nov, 11:48am");
    expect(jobStatusTime({ status: "COMPLETED", statusChangedAt: "2025-03-04T16:00:00+08:00" }, NOW)).toBe("Done 4 Mar 2025, 4:00pm");
  });
});

describe("jobWaitingFor", () => {
  it.each<[JobStatus, string]>([
    ["OPEN", "Waiting for a plumber to accept"],
    ["ACCEPTED", "Waiting for the plumber’s quote"],
    ["QUOTED", "Waiting for you to approve the quote"],
    ["CONFIRMED", "Waiting for the plumber to set off"],
    ["IN_PROGRESS", "Waiting for the plumber to finish"],
    ["DONE", "Waiting for you to confirm it’s done"],
  ])("%s → %s", (status, expected) => {
    expect(waiting(status, "PLUMBER")).toBe(expected);
  });

  it("names the job's trade", () => {
    expect(waiting("ACCEPTED", "LOCKSMITH")).toBe("Waiting for the locksmith’s quote");
    expect(waiting("IN_PROGRESS", "ELECTRICIAN")).toBe("Waiting for the electrician to finish");
  });

  it("uses the right article while open ('an electrician', like the status pill)", () => {
    expect(waiting("OPEN", "LOCKSMITH")).toBe("Waiting for a locksmith to accept");
    expect(waiting("OPEN", "ELECTRICIAN")).toBe("Waiting for an electrician to accept");
  });

  it("waits for nothing once done or cancelled", () => {
    expect(waiting("COMPLETED", "PLUMBER")).toBeUndefined();
    expect(waiting("CANCELLED", "PLUMBER")).toBeUndefined();
  });
});

describe("jobStageLabel", () => {
  it.each<[JobStatus, string]>([
    ["OPEN", "Step 1 of 4 · Posted"],
    ["ACCEPTED", "Step 2 of 4 · Accepted"],
    ["QUOTED", "Step 2 of 4 · Accepted"],
    ["CONFIRMED", "Step 3 of 4 · Quote approved"],
    ["IN_PROGRESS", "Step 3 of 4 · Quote approved"],
    ["DONE", "Step 3 of 4 · Quote approved"],
    ["COMPLETED", "Step 4 of 4 · Done"],
    ["CANCELLED", "Stopped at step 1 · Posted"],
  ])("%s → %s", (status, expected) => {
    expect(jobStageLabel({ status, approvedQuote: null })).toBe(expected);
  });
});

describe("formatDate", () => {
  it("keeps the date as written in Singapore time, even just after midnight there", () => {
    expect(formatDate("2026-12-05T00:30:00.000+08:00")).toBe("5 Dec 2026");
    expect(formatDate("2026-12-31T23:59:59.999+08:00")).toBe("31 Dec 2026");
  });

  it("returns anything else as it is", () => {
    expect(formatDate("soon")).toBe("soon");
  });
});

describe("the visit, for each side", () => {
  it.each<[JobStatus, VisitStatus, string]>([
    ["ACCEPTED", "ON_THE_WAY", "On the way"],
    ["CONFIRMED", "ON_THE_WAY", "On the way"],
    ["ACCEPTED", "ARRIVED", "Arrived"],
    ["CONFIRMED", "ARRIVED", "Arrived"],
    ["QUOTED", "ARRIVED", "Quote to approve"],
    ["IN_PROGRESS", "ARRIVED", "In progress"],
    ["DONE", "ARRIVED", "Confirm it’s done"],
  ])("%s while %s reads %s", (status, visitStatus, label) => {
    expect(pill(status, "PLUMBER", { visitStatus }).label).toBe(label);
  });

  it("words the handyman's side as theirs", () => {
    expect(pill("QUOTED", "PLUMBER", {}, "HANDYMAN")).toMatchObject({ label: "Waiting for approval", tone: "info" });
    expect(pill("DONE", "PLUMBER", {}, "HANDYMAN")).toMatchObject({ label: "Awaiting confirmation", tone: "info" });
    expect(pill("OPEN", "PLUMBER", {}, "HANDYMAN").label).toBe("Open");
    expect(waiting("QUOTED", "PLUMBER", "NONE", "HANDYMAN")).toBe("Waiting for the customer to approve your quote");
    expect(waiting("ACCEPTED", "PLUMBER", "ARRIVED", "HANDYMAN")).toBe("You’ve arrived. Send your quote");
    expect(waiting("OPEN", "PLUMBER", "NONE", "HANDYMAN")).toBeUndefined();
  });

  it("follows the visit in the waiting line", () => {
    expect(waiting("ACCEPTED", "PLUMBER", "ON_THE_WAY")).toBe("The plumber is on the way. You’ll approve a quote before any work");
    expect(waiting("CONFIRMED", "LOCKSMITH", "ARRIVED")).toBe("The locksmith has arrived. Work hasn’t started yet");
  });
});

describe("cancelled jobs", () => {
  it("stay at the step they stopped", () => {
    const cancelled = { status: "CANCELLED" as const, approvedQuote: null };
    expect(jobStepIndex(cancelled)).toBe(0);
    expect(jobStepIndex({ ...cancelled, handyman: {} })).toBe(1);
    expect(jobStepIndex({ ...cancelled, acceptedAt: "2026-11-22T11:48:00+08:00" })).toBe(1);
    expect(jobStepIndex({ ...cancelled, approvedQuote: quote({ status: "APPROVED" }), handyman: {} })).toBe(2);
    expect(isFinished("CANCELLED")).toBe(true);
    expect(isFinished("DONE")).toBe(false);
  });

  it("reads Expired when nobody accepted in time", () => {
    const cancellation = { by: "SYSTEM" as const, reasonCode: "EXPIRED" };
    expect(pill("CANCELLED", "PLUMBER", { cancellation }).label).toBe("Expired");
    expect(cancellationMessage({ trade: "PLUMBER", cancellation })).toBe("No one accepted in time. Post it again when you’re ready.");
  });

  it.each<["CUSTOMER" | "HANDYMAN" | "SYSTEM", string | null, string, string]>([
    ["CUSTOMER", "CHANGED_PLANS", "You cancelled this job.", "The customer cancelled this job."],
    ["HANDYMAN", "CUSTOMER_NOT_HOME", "Your plumber arrived but couldn’t find anyone home, so the job was closed. You can post it again.", "You closed this job because no one was home."],
    ["SYSTEM", "HANDYMAN_ACCOUNT_DELETED", "The plumber’s account was deleted, so this job was closed. You can post it again.", "This job was closed."],
    ["SYSTEM", "CUSTOMER_ACCOUNT_DELETED", "This job was closed.", "The customer’s account was deleted, so this job was closed."],
    ["SYSTEM", "ACCOUNT_UNAVAILABLE", "Your plumber can’t carry on with this job, so it was closed. You can post it again.", "The customer can’t carry on with this job, so it was closed."],
    ["SYSTEM", "SOMETHING_NEW", "This job was cancelled.", "This job was cancelled."],
    ["SYSTEM", null, "This job was cancelled.", "This job was cancelled."],
  ])("by %s (%s)", (by, reasonCode, theirs, mine) => {
    const job = { trade: "PLUMBER" as const, cancellation: { by, reasonCode } };
    expect(cancellationMessage(job)).toBe(theirs);
    expect(cancellationMessage(job, "HANDYMAN")).toBe(mine);
  });
});

describe("handymanName", () => {
  it("prefers the full name, then the username, and says when the account is gone", () => {
    expect(handymanName({ fullName: "Samuel Tan", username: "sam" })).toBe("Samuel Tan");
    expect(handymanName({ fullName: null, username: "sam" })).toBe("sam");
    expect(handymanName({ fullName: null, username: null })).toBe("Handyman (account deleted)");
  });
});

describe("postedAgo", () => {
  const now = new Date("2026-12-09T04:00:00Z");
  const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();
  it("reads in plain words", () => {
    expect(postedAgo(ago(20_000), now)).toBe("Posted just now");
    expect(postedAgo(ago(12 * 60_000 + 30_000), now)).toBe("Posted 12 min ago");
    expect(postedAgo(ago(59 * 60_000), now)).toBe("Posted 59 min ago");
    expect(postedAgo(ago(60 * 60_000), now)).toBe("Posted 1 hr ago");
    expect(postedAgo(ago(5.5 * 3_600_000), now)).toBe("Posted 5 hr ago");
    expect(postedAgo(ago(24 * 3_600_000), now)).toBe("Posted 1 day ago");
    expect(postedAgo(ago(3 * 86_400_000), now)).toBe("Posted 3 days ago");
  });
  it("never goes negative when the phone's clock is behind", () => {
    expect(postedAgo(ago(-5 * 60_000), now)).toBe("Posted just now");
  });
});

describe("etaText", () => {
  it("is only for a handyman on the way who gave an estimate", () => {
    expect(etaText({ visitStatus: "ON_THE_WAY", etaMinutes: 15 })).toBe("Arriving in about 15 min");
    expect(etaText({ visitStatus: "ON_THE_WAY", etaMinutes: null })).toBeUndefined();
    expect(etaText({ visitStatus: "ARRIVED", etaMinutes: 15 })).toBeUndefined();
    expect(etaText({ visitStatus: "NONE", etaMinutes: 15 })).toBeUndefined();
  });
});

describe("formatExpiry", () => {
  const now = new Date("2026-12-09T03:00:00Z"); // 11am in Singapore
  it("says today, tomorrow or the day, and the time in Singapore", () => {
    expect(formatExpiry("2026-12-09T18:00:00.000+08:00", now)).toBe("today at 6pm");
    expect(formatExpiry("2026-12-10T12:00:00.000+08:00", now)).toBe("tomorrow at 12pm");
    expect(formatExpiry("2026-12-12T15:30:00.000+08:00", now)).toBe("Sat 12 Dec at 3:30pm");
  });
  it("the waiting line never promises anyone will come", () => {
    expect(expiryLine("2026-12-09T18:00:00.000+08:00", now)).toBe("No one has accepted yet. We’ll cancel it automatically today at 6pm if no one does.");
  });
});

describe("open job with offers", () => {
  const open = (offerCount?: number | null) => jobStatusPill({ status: "OPEN", trade: "PLUMBER", visitStatus: "NONE", cancellation: null, offerCount });
  it("the customer's pill says how many offers wait, instead of the waiting text", () => {
    expect(open(3)).toMatchObject({ label: "3 offers", tone: "warning" });
    expect(open(1).label).toBe("1 offer");
  });
  it("no offers, no count (flag off) or the handyman's side: as before", () => {
    expect(open(0).label).toBe("Finding a plumber");
    expect(open().label).toBe("Finding a plumber");
    expect(open(null).label).toBe("Finding a plumber");
    expect(jobStatusPill({ status: "OPEN", trade: "PLUMBER", visitStatus: "NONE", cancellation: null, offerCount: 3 }, "HANDYMAN").label).toBe("Open");
  });
  it("the waiting line follows", () => {
    const w = (offerCount?: number) => jobWaitingFor({ status: "OPEN", trade: "PLUMBER", visitStatus: "NONE", offerCount });
    expect(w(2)).toBe("Waiting for you to choose from 2 offers");
    expect(w(0)).toBe("Waiting for handymen to offer");
    expect(w()).toBe("Waiting for a plumber to accept");
  });
});
