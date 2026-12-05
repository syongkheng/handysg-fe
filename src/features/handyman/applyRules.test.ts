// The same cases as the backend's (Handyman.test.ts, "the applicant's full name").
import { checkApplication } from "./applyRules";

const nameError = (realName: string) => checkApplication("LOCKSMITH", realName, "", false).realName;

describe("the applicant's full name", () => {
  it.each(["\u200B\u200B", "Tan\u200BAh Kow", "Tan Ah Kow\u2060", "Ta\u00ADn", "\u3164\u3164", "\u115F\u1160", "\u2800\u2800", "Tan\u{E0041}", "Tan\uFEFFKow"])("refuses invisible or formatting characters in %j", (name) => {
    expect(nameError(name)).toBe("That name has characters that can’t be used. Type it again.");
  });

  it.each(["\u200C\u200D", "12", "--", "A.", "@ \u200D 1", "\u0301\u0301", "\u{1F600}\u{1F600}"])("needs two letters: refuses %j", (name) => {
    expect(nameError(name)).toBe("Enter your full name, with at least 2 letters.");
  });

  it.each(["Li", "A B", "陈伟", "می\u200Cخواهم", "ක්\u200Dරිශාන්", "അവന്\u200D", "रवि", "สมชาย", "葛\u{E0100}城", "ᠠ\u180Bᠨ", "김민준"])("takes %j", (name) => {
    expect(nameError(name)).toBeUndefined();
  });
});
