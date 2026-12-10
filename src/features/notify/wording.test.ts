import { LICENCE_PATH, licenceNoticeIcon, licenceNoticeTitle } from "./wording";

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
