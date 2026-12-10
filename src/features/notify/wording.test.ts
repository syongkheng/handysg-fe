import { LICENCE_PATH, licenceNoticeIcon, licenceNoticeTitle, notificationIcon, notificationPath, notificationTitle } from "./wording";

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
