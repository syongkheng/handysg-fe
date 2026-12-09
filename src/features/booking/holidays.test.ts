import { publicHoliday } from "./holidays";

describe("publicHoliday", () => {
  it("names a listed date and leaves others alone", () => {
    expect(publicHoliday("2026-12-25")).toBe("Christmas Day");
    expect(publicHoliday("2027-02-08")).toBe("Chinese New Year (off in lieu)");
    expect(publicHoliday("2026-12-24")).toBeUndefined();
  });
});
