import { approval } from "@/test/workSetup";
import { handymanAccess } from "./access";

jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());

describe("handymanAccess", () => {
  it.each([
    ["nothing applied", [], "none"],
    ["pending", [approval({ status: "PENDING" })], "none"],
    ["approved", [approval()], "approved"],
    ["one approval among expired ones", [approval({ status: "EXPIRED" }), approval({ trade: "LOCKSMITH" })], "approved"],
    ["only expired", [approval({ status: "EXPIRED" })], "lapsed"],
    ["suspended, whatever the status", [approval({ suspended: true })], "suspended"],
  ])("%s", (_what, applications, access) => {
    expect(handymanAccess(applications)).toBe(access);
  });
});
