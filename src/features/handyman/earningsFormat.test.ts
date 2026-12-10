import { breakdownRows, EARNINGS_NOTE, jobsText } from "./earningsFormat";

describe("earnings wording", () => {
  it("counts jobs", () => {
    expect(jobsText(0)).toBe("0 jobs");
    expect(jobsText(1)).toBe("1 job");
    expect(jobsText(12)).toBe("12 jobs");
  });

  it("lists what the quote was made of in S$, leaving out what cost nothing", () => {
    expect(breakdownRows({ callOutFeeCents: 3500, labourCents: 120050, partsCents: 0 })).toEqual([
      { label: "Call-out fee", amount: "S$35.00" },
      { label: "Labour", amount: "S$1,200.50" },
    ]);
    expect(breakdownRows({ callOutFeeCents: 0, labourCents: 0, partsCents: 0 })).toEqual([]);
  });

  it("never talks about balances or payouts", () => {
    expect(EARNINGS_NOTE).not.toMatch(/balance|payout|withdraw|credit/i);
  });
});
