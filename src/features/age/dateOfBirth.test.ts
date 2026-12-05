import { ageInYears, formatDateOfBirth, isAdult, readDateOfBirth } from "./dateOfBirth";

const NOW = new Date("2026-12-05T04:00:00Z");
const parts = (day: string, month: string, year: string) => ({ day, month, year });

describe("readDateOfBirth", () => {
  it("pads the day and month into YYYY-MM-DD", () => {
    expect(readDateOfBirth(parts("5", "3", "1990"), NOW)).toEqual({ iso: "1990-03-05" });
  });

  it.each([
    [parts("", "3", "1990"), "Please enter your full date of birth."],
    [parts("5", "3", "90"), "Please enter your full date of birth."],
    [parts("31", "4", "1990"), "That date doesn’t seem to exist. Please check the day, month and year."],
    [parts("29", "2", "1999"), "That date doesn’t seem to exist. Please check the day, month and year."],
    [parts("1", "13", "1990"), "That date doesn’t seem to exist. Please check the day, month and year."],
    [parts("6", "12", "2026"), "That date is in the future. Please check it."],
    [parts("31", "12", "1899"), "Please enter a year from 1900 onwards."],
  ])("refuses %j", (input, error) => {
    expect(readDateOfBirth(input, NOW)).toEqual({ error });
  });

  it("takes today and 1 January 1900", () => {
    expect(readDateOfBirth(parts("5", "12", "2026"), NOW).iso).toBe("2026-12-05");
    expect(readDateOfBirth(parts("1", "1", "1900"), NOW).iso).toBe("1900-01-01");
  });
});

describe("isAdult", () => {
  it("counts from the 18th birthday, in Singapore time", () => {
    expect(isAdult("2008-12-05", NOW)).toBe(true);
    expect(isAdult("2008-12-06", NOW)).toBe(false);
    // 16:00 UTC is already the next day in Singapore.
    expect(isAdult("2008-12-06", new Date("2026-12-05T16:00:00Z"))).toBe(true);
  });

  it("makes a 29 February birthday 18 on 1 March in other years", () => {
    expect(isAdult("2008-02-29", new Date("2026-02-28T04:00:00Z"))).toBe(false);
    expect(isAdult("2008-02-29", new Date("2026-03-01T04:00:00Z"))).toBe(true);
  });
});

it.each([
  ["2008-12-05", "2026-12-05T04:00:00Z", 18],
  ["2008-12-06", "2026-12-05T04:00:00Z", 17],
  ["2008-12-06", "2026-12-05T16:00:00Z", 18],
  ["2012-02-29", "2026-02-28T04:00:00Z", 13],
  ["2012-02-29", "2026-03-01T04:00:00Z", 14],
  ["2026-12-05", "2026-12-05T04:00:00Z", 0],
])("someone born %s is, at %s, %i", (born, at, age) => {
  expect(ageInYears(born, new Date(at))).toBe(age);
});

it("spells the month out", () => {
  expect(formatDateOfBirth("2010-03-05")).toBe("5 March 2010");
});
