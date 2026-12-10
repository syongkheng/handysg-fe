import { approval } from "@/test/workSetup";
import { handymanAccess } from "./access";
import { closedReason, renewClosedReason } from "./applyRules";
import { groupByTrade, licenceOf, licenceRows, renewalOf } from "./tradeLicences";

jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());

const APPROVED = approval({ id: "Old00001", expiresOn: "2027-03-03" });
const PENDING_RENEWAL = approval({ id: "Ren00001", status: "PENDING", renewal: true, reviewedAt: null });
const REJECTED_RENEWAL = approval({ id: "Ren00002", status: "REJECTED", renewal: true, rejectReason: "Blurry", canReapply: true });
const LOCKSMITH = approval({ id: "Lk000001", trade: "LOCKSMITH", licenceType: "NONE", licenceNo: null });

describe("groupByTrade", () => {
  it("nests a pending renewal under its approved licence", () => {
    expect(groupByTrade([PENDING_RENEWAL, APPROVED])).toEqual([{ trade: "PLUMBER", main: APPROVED, renewal: PENDING_RENEWAL }]);
  });

  it("nests a rejected renewal, in trade order", () => {
    expect(groupByTrade([LOCKSMITH, REJECTED_RENEWAL, APPROVED]).map((g) => [g.trade, g.main?.id, g.renewal?.id])).toEqual([
      ["PLUMBER", "Old00001", "Ren00002"],
      ["LOCKSMITH", "Lk000001", undefined],
    ]);
  });

  it("leaves a first application alone, and treats a missing `renewal` (older server) as false", () => {
    const first = approval({ status: "PENDING" });
    expect("renewal" in first).toBe(false);
    expect(groupByTrade([first])).toEqual([{ trade: "PLUMBER", main: first, renewal: undefined }]);
    expect(licenceRows([first, PENDING_RENEWAL])).toEqual([first]);
    expect(licenceOf([PENDING_RENEWAL, APPROVED], "PLUMBER")).toBe(APPROVED);
    expect(renewalOf([APPROVED], "PLUMBER")).toBeUndefined();
  });
});

describe("consumers with two rows for a trade", () => {
  it("access reads the approved licence, whatever the renewal row says", () => {
    expect(handymanAccess([PENDING_RENEWAL, APPROVED])).toBe("approved");
    expect(handymanAccess([REJECTED_RENEWAL, APPROVED])).toBe("approved");
    expect(handymanAccess([PENDING_RENEWAL, approval({ status: "EXPIRED", renewalPending: true })])).toBe("lapsed");
    expect(handymanAccess([approval({ suspended: true }), PENDING_RENEWAL])).toBe("suspended");
  });

  it("'already applied' reasons read the licence, not the renewal", () => {
    expect(closedReason([PENDING_RENEWAL, APPROVED], "PLUMBER")).toBe("Already approved");
    expect(closedReason([approval({ status: "EXPIRED", renewalPending: true }), PENDING_RENEWAL], "PLUMBER")).toBe("Renewal already in progress");
  });
});

describe("renewClosedReason", () => {
  it("is open only when the server says canRenew, or a rejected renewal may be sent again", () => {
    expect(renewClosedReason([approval({ canRenew: true })], "PLUMBER")).toBeUndefined();
    expect(renewClosedReason([APPROVED], "PLUMBER")).toBe("You can’t renew this licence yet");
    expect(renewClosedReason([APPROVED, REJECTED_RENEWAL], "PLUMBER")).toBeUndefined();
    expect(renewClosedReason([approval({ canRenew: true, renewalPending: true }), PENDING_RENEWAL], "PLUMBER")).toBe("Renewal already in progress");
    expect(renewClosedReason([approval({ canRenew: true, suspended: true })], "PLUMBER")).toMatch("suspended");
  });
});
