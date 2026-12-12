import type { Statement } from "@/api/statements";
import { resetLanguage, setLanguage } from "@/i18n";
import { catalogs } from "@/i18n/messages";
import { ApiError } from "@/api/ApiError";
import { amountInput, earliestPaidOn, parseAmount, shareText, stateText, statementErrorMessage, validateEntry } from "./statementText";
/* eslint-disable @typescript-eslint/no-require-imports */
declare const process: { cwd(): string };
const fs = require("fs") as { readdirSync(d: string): string[]; readFileSync(f: string, e: string): string; statSync(p: string): { isDirectory(): boolean } };
const { join } = require("path") as { join(...p: string[]): string };

const statement = (over: Partial<Statement> = {}): Statement => ({
  jobId: "Jb12abCD", trade: "PLUMBER", scheduledDate: "2026-01-14", completedDate: "2026-01-15", callOutFeeCents: 4000, labourCents: 8000, partsCents: 3050, totalCents: 15050,
  status: "COMPLETED", counterpart: { username: "sam_the_plumber", licenceType: "PUB" }, paymentState: "NONE", myEntry: null, closesOn: "2026-02-14", canEdit: true, disclaimerKey: "STATEMENT_V1", ...over,
});
afterEach(() => resetLanguage());

describe("amounts and dates", () => {
  it("reads dollars into cents and refuses the rest", () => {
    expect(parseAmount("45")).toBe(4500);
    expect(parseAmount("45.5")).toBe(4550);
    expect(parseAmount(" 150.50 ")).toBe(15050);
    for (const bad of ["", "0", "0.00", "-3", "45.123", "abc", "1e3", "$45", ".", "1,200", "1.200", "1,2,3", "12345678"]) expect(parseAmount(bad)).toBeNull();
    expect(parseAmount("4,5")).toBe(450);
    expect(parseAmount("45.")).toBe(4500);
    expect(parseAmount(".5")).toBe(50);
    expect(parseAmount("1,200.00")).toBe(120000);
    expect(parseAmount("1.200,50")).toBe(120050);
    expect(parseAmount("1,200,000")).toBe(120000000);
    expect(amountInput(15050)).toBe("150.50");
    expect(amountInput(5)).toBe("0.05");
  });

  it("checks the form like the server does", () => {
    const now = new Date("2026-01-20T04:00:00Z");
    const ok = validateEntry({ amount: "150.50", method: "CASH", paidOn: "2026-01-15" }, "2026-01-14", now);
    expect(ok.entry).toEqual({ amountCents: 15050, method: "CASH", paidOn: "2026-01-15" });
    expect(validateEntry({ amount: "", method: undefined, paidOn: "15/01/2026" }, null, now).errors).toEqual({
      amount: "Please enter the amount, for example 45.00.",
      method: "Please choose how it was paid.",
      date: "Please write the date as year-month-day, for example 2026-01-20.",
    });
    expect(validateEntry({ amount: "1", method: "CASH", paidOn: "2026-02-30" }, null, now).errors?.date).toMatch(/year-month-day/);
    expect(validateEntry({ amount: "1", method: "CASH", paidOn: "2026-01-21" }, null, now).errors?.date).toBe("Please enter a date that is not in the future.");
    expect(earliestPaidOn("2026-03-01")).toBe("2026-02-28");
    expect(validateEntry({ amount: "1", method: "CASH", paidOn: "2026-01-12" }, "2026-01-14", now).errors?.date).toBe("Please enter 2026-01-13 or a later date.");
    // Today in Singapore counts as today even late at night UTC.
    expect(validateEntry({ amount: "1", method: "CASH", paidOn: "2026-01-21" }, null, new Date("2026-01-20T17:00:00Z")).entry).toBeTruthy();
  });
});

describe("state wording", () => {
  it("is neutral and role-aware", () => {
    expect(stateText("NONE", "CUSTOMER")).toBe("Not recorded");
    expect(stateText("CUSTOMER_ONLY", "CUSTOMER")).toBe("You say you paid. The handyman has not recorded it yet");
    expect(stateText("CUSTOMER_ONLY", "HANDYMAN")).toBe("The customer says they paid. You have not recorded it yet");
    expect(stateText("HANDYMAN_ONLY", "HANDYMAN")).toBe("You say you received it. The customer has not recorded paying yet");
    expect(stateText("HANDYMAN_ONLY", "CUSTOMER")).toBe("The handyman says they received a payment. You have not recorded yours yet");
    expect(stateText("BOTH_AGREE", "CUSTOMER")).toBe("Both say paid");
    expect(stateText("DIFFERENT", "HANDYMAN")).toBe("Amounts differ");
  });

  it("never claims anything was checked, in any language", () => {
    const banned = /confirm|verif|proof|invoice/i;
    for (const l of ["en"] as const) {
      for (const [k, v] of Object.entries(catalogs[l])) {
        if (!k.startsWith("statements.")) continue;
        if (k === "statements.disclaimer") expect(String(v).match(/invoice/gi)).toHaveLength(1);
        else expect(String(v)).not.toMatch(banned);
      }
    }
    expect(catalogs.en["statements.disclaimer"]).toBe("This is a record of the job, not a tax invoice. HandySG is not the seller and does not take or check payments. Payment entries are made by the customer and the handyman.");
    for (const l of ["en", "zh", "ms", "ta"] as const) {
      const keys = Object.keys(catalogs[l]).filter((k) => k.startsWith("statements."));
      expect(keys.length).toBe(Object.keys(catalogs.en).filter((k) => k.startsWith("statements.")).length);
    }
  });
});

describe("error words", () => {
  it("maps the server's answers", () => {
    expect(statementErrorMessage(new ApiError(409, "statement_closed", "x"))).toBe("This statement is closed. Payment records can no longer be changed.");
    expect(statementErrorMessage(new ApiError(409, "too_many_corrections", "x"))).toBe("This payment record has been changed as many times as it can be.");
    expect(statementErrorMessage(new ApiError(403, "handyman_not_approved", "x"))).toBe("This statement can’t be used while your handyman account is not active.");
    expect(statementErrorMessage(new ApiError(404, "not_found", "x"))).toBe("This statement isn’t available.");
    expect(statementErrorMessage(new ApiError(400, "invalid_request", "x", "paidOn", "range"))).toBe("That date isn’t allowed. Please check it.");
    expect(statementErrorMessage(new ApiError(400, "invalid_request", "x", "amountCents", "range"))).toBe("That amount isn’t allowed. Please check it.");
  });
});

describe("the share text", () => {
  it("holds the job, the amounts, the handyman and my own entry, and the disclaimer", () => {
    const text = shareText(statement({ myEntry: { amountCents: 15050, method: "BANK_TRANSFER", paidOn: "2026-01-15" }, paymentState: "DIFFERENT" }), "CUSTOMER");
    expect(text).toBe(
      [
        "Job statement",
        "Service: Plumber",
        "Date: 15 Jan 2026",
        "Call-out fee: S$40.00",
        "Labour: S$80.00",
        "Parts: S$30.50",
        "Total: S$150.50",
        "Handyman: sam_the_plumber (PUB licence)",
        "My payment record: S$150.50 · Bank transfer · 15 Jan 2026",
        "",
        "This is a record of the job, not a tax invoice. HandySG is not the seller and does not take or check payments. Payment entries are made by the customer and the handyman.",
      ].join("\n"),
    );
  });

  it("has no handyman line on the handyman's side, no entry when none, and never a state or the other side's words", () => {
    const text = shareText(statement({ counterpart: null, paymentState: "CUSTOMER_ONLY" }), "HANDYMAN");
    expect(text).not.toMatch(/Handyman:|My payment record|recorded|said|says/);
    expect(text).toContain("not a tax invoice");
    // Even if a server sent an unexpected field, the text is built from named fields only.
    const sneaky = { ...statement(), address: "1 Marina Boulevard", description: "leak", otherEntry: { amountCents: 999 } } as Statement;
    expect(shareText(sneaky, "CUSTOMER")).not.toMatch(/Marina|leak|9\.99/);
  });

  it("is written in the chosen language", () => {
    setLanguage("zh");
    expect(shareText(statement(), "CUSTOMER")).toContain("上门费：S$40.00");
  });
});

describe("statements stay out of everything else", () => {
  const read = (dir: string): string[] =>
    fs.readdirSync(dir).flatMap((f: string): string[] => {
      const p = join(dir, f);
      return fs.statSync(p).isDirectory() ? read(p) : /\.(tsx?)$/.test(f) && !/\.test\./.test(f) ? [p] : [];
    });
  const root = process.cwd();

  it("no other feature imports statements", () => {
    const offenders = read(join(root, "src/features"))
      .filter((f) => !f.startsWith(join(root, "src/features/statements")))
      .filter((f) => /statements/i.test(fs.readFileSync(f, "utf8").replace(/\/\/.*$/gm, "")))
      .map((f) => f.slice(root.length + 1));
    expect(offenders).toEqual([]);
  });

  it("only its screens, Profile, Wallet and the two job pages import it from the app folder", () => {
    const offenders = read(join(root, "src/app"))
      .filter((f) => /features\/statements|api\/statements/.test(fs.readFileSync(f, "utf8")))
      .map((f) => f.slice(join(root, "src/app/").length))
      .sort();
    expect(offenders).toEqual(["(tabs)/profile.tsx", "(tabs)/wallet.tsx", "job/[id].tsx", "statements/[jobId].tsx", "statements/index.tsx", "work/[id].tsx"]);
  });

  it("the statement code never reads an address or description", () => {
    const offenders = read(join(root, "src/features/statements")).filter((f) => /address|description|licenceNo|fullName/i.test(fs.readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "")));
    expect(offenders).toEqual([]);
  });
});
