// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// The customer's job once someone has accepted: who they are, and answering the quote.
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { ApiError } from "@/api/ApiError";
import { authApi } from "@/api/auth";
import { jobsApi, type CustomerJob } from "@/api/jobs";
import { tokenStore } from "@/auth/tokenStore";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { initials } from "@/features/jobs/HandymanCard";
import { tokens } from "@/test/authApiMock";
import { customerJob, handyman, quote } from "@/test/jobFixtures";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(() => Promise.resolve([])), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/jobs", () => ({
  ...jest.requireActual("@/api/jobs"),
  jobsApi: Object.fromEntries(["options", "post", "list", "get", "update", "cancel", "approveQuote", "declineQuote", "confirmDone", "notDone"].map((k) => [k, jest.fn()])),
}));
const auth = authApi as jest.Mocked<typeof authApi>;
const jobs = jobsApi as jest.Mocked<typeof jobsApi>;

const quoted = (over: Partial<CustomerJob> = {}) => customerJob({ status: "QUOTED", quote: quote(), actions: ["APPROVE_QUOTE", "DECLINE_QUOTE", "CANCEL"], ...over });
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));
const choose = (name: RegExp) => fireEvent.press(screen.getByRole("radio", { name }));
const confirm = async (name: string) => {
  await waitFor(() => expect(screen.getByRole("button", { name })).toBeEnabled(), { timeout: CONFIRM_ARM_MS * 4 });
  await press(name);
};
const open = async (job: CustomerJob) => {
  jobs.get.mockResolvedValue(job);
  await renderRouter(appRoutes, { initialUrl: "/job/Jb12abCD" });
  await screen.findByRole("header", { name: /job$/ });
};

beforeEach(async () => {
  jest.clearAllMocks();
  Object.values(auth).forEach((f) => f.mockReset());
  Object.values(jobs).forEach((f) => (f as jest.Mock).mockReset());
  auth.listAddresses.mockResolvedValue([]);
  await tokenStore.set("refresh-1");
  auth.refresh.mockResolvedValue(tokens());
});

describe("who accepted", () => {
  it("shows a plumber's name, licence and jobs done", async () => {
    await open(customerJob({ status: "ACCEPTED" }));
    expect(screen.getByText("Samuel Tan")).toBeOnTheScreen();
    expect(screen.getByText("ST")).toBeOnTheScreen();
    expect(screen.getByText("PUB-licensed plumber")).toBeOnTheScreen();
    expect(screen.getByText("Licence no. PUB-12345")).toBeOnTheScreen();
    expect(screen.getByText("3 jobs done on HandySG")).toBeOnTheScreen();
    expect(screen.queryByText("Name not checked")).toBeNull();
  });

  it("never calls a locksmith licensed, and says the name isn't checked", async () => {
    await open(customerJob({ trade: "LOCKSMITH", status: "ACCEPTED", handyman: handyman({ trade: "LOCKSMITH", licenceType: "NONE", licenceNo: null, nameChecked: false, jobsCompleted: 0 }) }));
    expect(screen.getByText("Name not checked")).toBeOnTheScreen();
    expect(screen.queryByText(/licensed|Licence no/)).toBeNull();
    expect(screen.queryByText(/done on HandySG/)).toBeNull();
  });

  it("falls back to the username once the job is over, and says when the account is gone", async () => {
    await open(customerJob({ status: "COMPLETED", handyman: handyman({ fullName: null, licenceNo: null }) }));
    expect(screen.getByText("sam_the_plumber")).toBeOnTheScreen();
  });

  it("copes with a deleted handyman", async () => {
    await open(customerJob({ status: "COMPLETED", handyman: handyman({ fullName: null, username: null, licenceNo: null }) }));
    expect(screen.getByText("Handyman (account deleted)")).toBeOnTheScreen();
  });

  it("makes initials from names and usernames", () => {
    expect(initials("Samuel Tan Wei Ming")).toBe("ST");
    expect(initials("sam_the_plumber")).toBe("ST");
    expect(initials("  ali ")).toBe("A");
  });

  it("says when the handyman gave the job up", async () => {
    const at = "2026-11-22T11:48:00+08:00";
    await open(
      customerJob({
        events: [
          { type: "ACCEPTED", by: "HANDYMAN", reasonCode: null, note: null, at },
          { type: "RELEASED", by: "HANDYMAN", reasonCode: "TOO_FAR", note: null, at },
        ],
      }),
    );
    expect(screen.getByText("Your handyman had to give up this job")).toBeOnTheScreen();
    expect(screen.getByText("They say it’s too far. It’s open again for another plumber.")).toBeOnTheScreen();
  });

  it("shows the note they left", async () => {
    const at = "2026-11-22T11:48:00+08:00";
    await open(customerJob({ events: [{ type: "RELEASED", by: "HANDYMAN", reasonCode: "OTHER", note: "Van broke down", at }] }));
    expect(screen.getByText("It’s open again for another plumber.")).toBeOnTheScreen();
    expect(screen.getByText("Their note: “Van broke down”")).toBeOnTheScreen();
  });

  it.each(["HANDYMAN_ACCOUNT_DELETED", "ACCOUNT_UNAVAILABLE"])("doesn't say they gave up when the system released it (%s)", async (reasonCode) => {
    const at = "2026-11-22T11:48:00+08:00";
    await open(customerJob({ events: [{ type: "RELEASED", by: "SYSTEM", reasonCode, note: null, at }] }));
    expect(screen.getByText("Your handyman is no longer available")).toBeOnTheScreen();
    expect(screen.queryByText("Your handyman had to give up this job")).toBeNull();
  });
});

describe("answering the quote", () => {
  it("shows the figures and how payment works, with nothing chosen", async () => {
    await open(quoted());
    for (const figure of ["S$1.00", "S$80.00", "S$39.50", "S$120.50"]) expect(screen.getByText(figure)).toBeOnTheScreen();
    expect(screen.getByText("You pay the handyman directly after the job. HandySG doesn’t take payment in the app.")).toBeOnTheScreen();
    expect(screen.queryByRole("radio", { checked: true })).toBeNull();
    expect(screen.queryByRole("button", { name: "Approve quote" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Decline quote" })).toBeNull();
    expect(screen.queryByText("The repair cost is quoted by the handyman.", { exact: false })).toBeNull();
  });

  it("a first quote shows no 'Was'; a revised one shows what it replaces, with the handyman's note", async () => {
    await open(quoted());
    expect(screen.queryByText(/^Was /)).toBeNull();
  });

  it("a revised quote says 'Was S$X, now S$Y' with the note", async () => {
    await open(quoted({ previousQuoteTotalCents: 9000, quote: quote({ note: "Needs a longer pipe" }) }));
    expect(screen.getByText("Was S$90.00, now S$120.50")).toBeOnTheScreen();
    expect(screen.getByText("Note from the handyman: Needs a longer pipe")).toBeOnTheScreen();
  });

  it("approve: choose, submit, then confirm with the total read back", async () => {
    jobs.approveQuote.mockResolvedValue(customerJob({ status: "CONFIRMED", quote: quote({ status: "APPROVED" }), approvedQuote: quote({ status: "APPROVED" }), actions: ["CANCEL"] }));
    await open(quoted());
    await choose(/^Approve\./);
    expect(screen.queryByRole("button", { name: "Decline quote" })).toBeNull();
    await press("Approve quote");
    expect(screen.getByText("Call-out fee S$1.00, labour S$80.00 and parts S$39.50. Total S$120.50. You pay the plumber directly after the job is done.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Yes, approve" })).toBeDisabled();
    await confirm("Yes, approve");
    expect(jobs.approveQuote).toHaveBeenCalledWith("Jb12abCD", "Qt12abCD", "access-1");
    expect(await screen.findByText("Quote approved · current")).toBeOnTheScreen();
    expect(screen.queryByRole("radio")).toBeNull();
  });

  it("decline: confirms, saying an earlier approval still stands", async () => {
    jobs.declineQuote.mockResolvedValue(customerJob({ status: "CONFIRMED", quote: quote({ id: "Old", status: "APPROVED" }), approvedQuote: quote({ id: "Old", status: "APPROVED" }) }));
    await open(quoted({ approvedQuote: quote({ id: "Old", status: "APPROVED", totalCents: 5000 }) }));
    await choose(/^Decline\./);
    await press("Decline quote");
    expect(screen.getByText("You’re declining the S$120.50 quote. The plumber can send you a new one. The approved quote of S$50.00 still stands.")).toBeOnTheScreen();
    await confirm("Yes, decline");
    expect(jobs.declineQuote).toHaveBeenCalledWith("Jb12abCD", "Qt12abCD", "access-1");
  });

  it("if the quote was replaced (409), says so, shows the new one and clears the choice", async () => {
    jobs.approveQuote.mockRejectedValue(new ApiError(409, "quote_changed", "That quote has been replaced."));
    await open(quoted());
    jobs.get.mockResolvedValue(quoted({ quote: quote({ id: "New", labourCents: 9000, totalCents: 13050 }) }));
    await choose(/^Approve\./);
    await press("Approve quote");
    await confirm("Yes, approve");
    expect(await screen.findByText("The quote changed")).toBeOnTheScreen();
    expect(screen.getByText("That quote has been replaced.")).toBeOnTheScreen();
    expect(screen.getByText("S$130.50")).toBeOnTheScreen();
    expect(screen.queryByRole("radio", { checked: true })).toBeNull();
    expect(screen.queryByRole("button", { name: "Approve quote" })).toBeNull();
  });
});
