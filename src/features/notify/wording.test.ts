import { LICENCE_PATH, licenceNoticeIcon, licenceNoticeTitle, notificationIcon, notificationPath, noticeParams, notificationTitle } from "./wording";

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
