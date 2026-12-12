import { LICENCE_PATH, licenceNoticeIcon, licenceNoticeTitle, notificationIcon, notificationPath, noticeParams, notificationTitle, workParams } from "./wording";

describe("licence notice wording", () => {
  it.each([
    ["APPROVED", "Your plumber licence was approved"],
    ["REJECTED", "Your plumber licence was not approved. Open the application to see why."],
    ["RENEWAL_APPROVED", "Your plumber licence renewal was approved"],
    ["RENEWAL_REJECTED", "Your plumber licence renewal was not approved. Open the application to see why."],
    ["REMINDER_60", "Your plumber licence expires soon"],
    ["REMINDER_30", "Your plumber licence expires soon"],
    ["REMINDER_7", "Your plumber licence expires soon"],
    ["LAPSED", "Your plumber licence has expired"],
    ["SOMETHING_NEW", "Your plumber licence was updated"],
  ])("%s", (type, title) => {
    expect(licenceNoticeTitle(type, "PLUMBER")).toBe(title);
  });

  it("names the trade and picks an icon for each type", () => {
    expect(licenceNoticeTitle("APPROVED", "ELECTRICIAN")).toBe("Your electrician licence was approved");
    expect(licenceNoticeIcon("APPROVED")).toBe("checkCircle");
    expect(licenceNoticeIcon("REMINDER_7")).toBe("alert");
    expect(licenceNoticeIcon("LAPSED")).toBe("close");
    expect(licenceNoticeIcon("SOMETHING_NEW")).toBe("bell");
    expect(LICENCE_PATH).toBe("/handyman");
  });
});

describe("offer notice wording", () => {
  const at = (type: "OFFER_CHOSEN" | "OFFER_NOT_CHOSEN" | "OFFER_DECLINED") => notificationTitle({ type, side: "HANDYMAN", by: "CUSTOMER", reasonCode: null, trade: "PLUMBER" });
  it("says what happened, with no names, amounts or counts", () => {
    expect(at("OFFER_CHOSEN")).toBe("You were chosen");
    expect(at("OFFER_NOT_CHOSEN")).toBe("The customer chose another handyman");
    expect(at("OFFER_DECLINED")).toBe("The customer declined your offer");
  });
  it("opens the job when chosen, My offers otherwise", () => {
    expect(notificationPath("OFFER_CHOSEN", "HANDYMAN")).toBe("/work/[id]");
    expect(notificationPath("OFFER_NOT_CHOSEN", "HANDYMAN")).toBe("/work");
    expect(notificationPath("OFFER_DECLINED", "HANDYMAN")).toBe("/work");
    expect(notificationIcon("OFFER_CHOSEN")).toBe("checkCircle");
    expect(notificationIcon("OFFER_DECLINED")).toBe("close");
  });
});

describe("new job open notice (a favourite was asked for, never said)", () => {
  const open = (side: "HANDYMAN" | "CUSTOMER", trade: "PLUMBER" | "LOCKSMITH") => notificationTitle({ type: "JOB_OPEN", side, by: "SYSTEM", reasonCode: null, trade });
  it("says only that a new job of the trade is open", () => {
    expect(open("HANDYMAN", "PLUMBER")).toBe("A new plumber job is open");
    expect(open("HANDYMAN", "LOCKSMITH")).toBe("A new locksmith job is open");
  });
  it("opens Work, on the open jobs, with an icon", () => {
    expect(notificationPath("JOB_OPEN", "HANDYMAN")).toBe("/work");
    expect(notificationIcon("JOB_OPEN")).toBe("bell");
    expect(workParams("JOB_OPEN")).toMatchObject({ view: "available" });
    expect(workParams("OFFER_NOT_CHOSEN")).toMatchObject({ view: "offers" });
  });
});

describe("offer notices for the customer", () => {
  const n = (type: "OFFER_MADE" | "OFFER_QUOTED", trade: "PLUMBER" | "ELECTRICIAN") => notificationTitle({ type, side: "CUSTOMER", by: "HANDYMAN", reasonCode: null, trade });
  it("say only what happened and the trade", () => {
    expect(n("OFFER_MADE", "PLUMBER")).toBe("A plumber offered to do your job");
    expect(n("OFFER_MADE", "ELECTRICIAN")).toBe("An electrician offered to do your job");
    expect(n("OFFER_QUOTED", "PLUMBER")).toBe("A plumber sent a quote");
  });
  it("open the job, scrolled to its offers", () => {
    expect(notificationPath("OFFER_MADE", "CUSTOMER")).toBe("/job/[id]");
    expect(noticeParams("OFFER_MADE")).toEqual({ to: "offers" });
    expect(noticeParams("OFFER_QUOTED")).toEqual({ to: "offers" });
    expect(noticeParams("QUOTE_SENT")).toEqual({});
  });
});

describe("reminder notices", () => {
  const r = (type: "DONE_NUDGE" | "RATE_NUDGE", trade: "PLUMBER" | "ELECTRICIAN" = "PLUMBER") => notificationTitle({ type, side: "CUSTOMER", by: "SYSTEM", reasonCode: null, trade });
  it("say what is needed, with the trade", () => {
    expect(r("DONE_NUDGE")).toBe("Your plumber says the job is done. Please confirm or tell us if it is not done.");
    expect(r("RATE_NUDGE", "ELECTRICIAN")).toBe("How did your electrician job go? Leave a rating.");
  });
  it("have icons, open the job, and the rating one scrolls to the rating", () => {
    expect(notificationIcon("DONE_NUDGE")).toBe("alert");
    expect(notificationIcon("RATE_NUDGE")).toBe("star");
    expect(notificationPath("DONE_NUDGE", "CUSTOMER")).toBe("/job/[id]");
    expect(noticeParams("DONE_NUDGE")).toEqual({});
    expect(noticeParams("RATE_NUDGE")).toEqual({ to: "rating" });
  });
});

describe("job reminder notice (JOB_REMINDER)", () => {
  const r = (side: "CUSTOMER" | "HANDYMAN") => notificationTitle({ type: "JOB_REMINDER", side, by: "SYSTEM", reasonCode: null, trade: "PLUMBER" });
  it("says the job is tomorrow, to each side, with no content", () => {
    expect(r("CUSTOMER")).toBe("Reminder: your job is tomorrow");
    expect(r("HANDYMAN")).toBe("Reminder: you have a job tomorrow");
    expect(notificationIcon("JOB_REMINDER")).toBe("calendar");
    expect(notificationPath("JOB_REMINDER", "CUSTOMER")).toBe("/job/[id]");
    expect(notificationPath("JOB_REMINDER", "HANDYMAN")).toBe("/work/[id]");
  });
  it("a type this app doesn't know still gets the generic line", () => {
    expect(notificationTitle({ type: "BRAND_NEW" as "JOB_REMINDER", side: "CUSTOMER", by: "SYSTEM", reasonCode: null, trade: "PLUMBER" })).toBe("Your job was updated");
  });
});
