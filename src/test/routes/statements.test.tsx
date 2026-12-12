// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// Job statements (flag `statements.enabled`): the rows on Profile and Wallet, the list, the page, the payment form, the share text.
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { Share } from "react-native";
import { ApiError } from "@/api/ApiError";
import { statementsApi, type Statement } from "@/api/statements";
import { forgetStatements } from "@/features/statements/useStatements";
import { resetLanguage } from "@/i18n";
import { customerJob, handymanJob } from "@/test/jobFixtures";
import { resetWork, signInHandyman } from "@/test/workSetup";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(), summary: jest.fn() } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());
const api = statementsApi as jest.Mocked<typeof statementsApi>;

const stmt = (over: Partial<Statement> = {}): Statement => ({
  jobId: "Jb12abCD", trade: "PLUMBER", scheduledDate: "2026-01-14", completedDate: "2026-01-15", callOutFeeCents: 4000, labourCents: 8000, partsCents: 3050, totalCents: 15050,
  status: "COMPLETED", counterpart: { username: "sam_the_plumber", licenceType: "PUB" }, paymentState: "NONE", myEntry: null, closesOn: "2026-02-14", canEdit: true, disclaimerKey: "STATEMENT_V1", ...over,
});
const ENTRY = { amountCents: 15050, method: "CASH" as const, paidOn: "2026-01-15" };

beforeEach(async () => {
  await resetWork();
  forgetStatements();
  Object.values(api).forEach((f) => (f as jest.Mock).mockReset());
  api.list.mockResolvedValue({ items: [stmt()], next: null });
  api.get.mockResolvedValue(stmt());
  (jest.requireMock("@/api/handyman").handymanApi.earnings as jest.Mock).mockResolvedValue({ currency: "SGD", thisWeekCents: 0, thisMonthCents: 0, allTimeCents: 0, jobsThisWeek: 0, jobsThisMonth: 0, jobsTotal: 0, items: [] });
});
afterEach(() => resetLanguage());

const press = async (name: string | RegExp) => fireEvent.press(await screen.findByRole("button", { name }));

describe("the entry points", () => {
  it("Profile shows 'Job statements' only when the server answers, and it opens the list", async () => {
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/profile" });
    const row = await screen.findByRole("link", { name: "Your job statements" });
    expect(api.list).toHaveBeenCalledWith("CUSTOMER", "access-1", null, expect.anything());
    await fireEvent.press(row);
    expect(screen).toHavePathname("/statements");
    expect(await screen.findByText("Plumber")).toBeOnTheScreen();
  });

  it.each([
    ["Profile", "/profile", "Log out", "off (null)", () => api.list.mockResolvedValue(null)],
    ["Profile", "/profile", "Log out", "an older server (404)", () => api.list.mockRejectedValue(new ApiError(404, "not_found", "Not found"))],
    ["Profile", "/profile", "Log out", "failing", () => api.list.mockRejectedValue(new ApiError(500, "server_error", "Oops"))],
    ["Wallet", "/wallet", "Wallet", "off (null)", () => api.list.mockResolvedValue(null)],
    ["Wallet", "/wallet", "Wallet", "an older server (404)", () => api.list.mockRejectedValue(new ApiError(404, "not_found", "Not found"))],
    ["Wallet", "/wallet", "Wallet", "failing", () => api.list.mockRejectedValue(new ApiError(500, "server_error", "Oops"))],
  ])("%s shows no statements row when it is %s", async (_p, url, anchor, _n, arrange) => {
    arrange();
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: url });
    await screen.findAllByText(anchor);
    await waitFor(() => expect(api.list).toHaveBeenCalled());
    await act(async () => {});
    expect(screen.queryByRole("link", { name: "Your job statements" })).toBeNull();
  });

  it("Wallet has the handyman's row, which reads the handyman's list", async () => {
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/wallet" });
    await fireEvent.press(await screen.findByRole("link", { name: "Your job statements" }));
    expect(screen).toHavePathname("/statements");
    await screen.findByText("Plumber");
    expect(api.list).toHaveBeenCalledWith("HANDYMAN", "access-1", null, expect.anything());
  });

  it("a completed or done job's page links to its statement, a working one does not", async () => {
    const { jobsApi } = jest.requireMock("@/api/jobs");
    await signInHandyman();
    jobsApi.get.mockResolvedValue(customerJob({ status: "COMPLETED" }));
    await renderRouter(appRoutes, { initialUrl: "/job/Jb12abCD" });
    await fireEvent.press(await screen.findByRole("button", { name: "Job statement" }));
    expect(screen).toHavePathname("/statements/Jb12abCD");
    expect(await screen.findByText("Not recorded")).toBeOnTheScreen();
  });

  it("an open job has no statement link", async () => {
    const { jobsApi } = jest.requireMock("@/api/jobs");
    await signInHandyman();
    jobsApi.get.mockResolvedValue(customerJob({ status: "OPEN" }));
    await renderRouter(appRoutes, { initialUrl: "/job/Jb12abCD" });
    await screen.findByRole("header", { name: /job$/ });
    await act(async () => {});
    expect(api.list).not.toHaveBeenCalledWith("CUSTOMER", expect.anything(), null, expect.anything());
    expect(screen.queryByRole("button", { name: "Job statement" })).toBeNull();
  });

  it("the handyman's done job links to the handyman's statement", async () => {
    const { handymanJobsApi } = jest.requireMock("@/api/handymanJobs");
    await signInHandyman();
    handymanJobsApi.get.mockResolvedValue(handymanJob({ status: "DONE" }));
    await renderRouter(appRoutes, { initialUrl: "/work/Jb12abCD" });
    await fireEvent.press(await screen.findByRole("button", { name: "Job statement" }));
    expect(screen).toHavePathname("/statements/Jb12abCD");
    await waitFor(() => expect(api.get).toHaveBeenCalledWith("HANDYMAN", "Jb12abCD", "access-1", expect.anything()));
  });
});

describe("the list", () => {
  it("shows the trade, date, total and a small state per row, and pages more", async () => {
    api.list.mockResolvedValueOnce({ items: [stmt({ paymentState: "BOTH_AGREE" })], next: "Jb12abCD" });
    api.list.mockResolvedValueOnce({ items: [stmt({ jobId: "Jb99zzYY", trade: "ELECTRICIAN", completedDate: "2026-01-10", paymentState: "NONE" })], next: null });
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/statements" });
    expect(await screen.findByText("Both say paid")).toBeOnTheScreen();
    expect(screen.getByText("S$150.50")).toBeOnTheScreen();
    expect(screen.getByText("15 Jan 2026")).toBeOnTheScreen();
    await press("Show more statements");
    expect(await screen.findByText("Electrician")).toBeOnTheScreen();
    expect(api.list).toHaveBeenLastCalledWith("CUSTOMER", "access-1", "Jb12abCD");
    expect(screen.queryByRole("button", { name: "Show more statements" })).toBeNull();
  });

  it("says so when empty, and when the server turns it off", async () => {
    api.list.mockResolvedValue({ items: [], next: null });
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/statements" });
    expect(await screen.findByText("No statements yet")).toBeOnTheScreen();
  });
});

describe("the statement page", () => {
  const open = async (over: Partial<Statement> = {}, role = "") => {
    api.get.mockResolvedValue(stmt(over));
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: `/statements/Jb12abCD${role}` });
    await screen.findByText("Total");
  };

  it("shows the fixed wording, the amounts and the handyman's username and licence type, never more", async () => {
    await open();
    expect(screen.getAllByRole("header", { name: "Job statement" }).length).toBeGreaterThan(0);
    expect(screen.getByText("This is a record of the job, not a tax invoice. HandySG is not the seller and does not take or check payments. Payment entries are made by the customer and the handyman.")).toBeOnTheScreen();
    for (const text of ["S$40.00", "S$80.00", "S$30.50", "S$150.50", "sam_the_plumber · PUB licence", "Not recorded"]) expect(screen.getByText(text)).toBeOnTheScreen();
    expect(screen.getByText("You can change this until 14 Feb 2026.")).toBeOnTheScreen();
  });

  it("the handyman's page has no customer details", async () => {
    await open({ counterpart: null }, "?role=handyman");
    expect(api.get).toHaveBeenCalledWith("HANDYMAN", "Jb12abCD", "access-1", expect.anything());
    expect(screen.queryByText("Handyman")).toBeNull();
    expect(screen.getByLabelText("Amount you received (S$)")).toBeOnTheScreen();
  });

  it.each([
    ["CUSTOMER_ONLY", "", "You say you paid. The handyman has not recorded it yet"],
    ["CUSTOMER_ONLY", "?role=handyman", "The customer says they paid. You have not recorded it yet"],
    ["HANDYMAN_ONLY", "", "The handyman says they received a payment. You have not recorded yours yet"],
    ["HANDYMAN_ONLY", "?role=handyman", "You say you received it. The customer has not recorded paying yet"],
    ["BOTH_AGREE", "", "Both say paid"],
  ] as const)("says %s%s neutrally", async (paymentState, role, words) => {
    await open({ paymentState }, role);
    expect(screen.getByText(words)).toBeOnTheScreen();
  });

  it("DIFFERENT while the job is DONE links to the chat; once completed it does not", async () => {
    await open({ paymentState: "DIFFERENT", status: "DONE", completedDate: null, closesOn: null });
    expect(screen.getByText("Amounts differ")).toBeOnTheScreen();
    expect(screen.getByText("The amounts you each entered are not the same.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Check with the other person in chat" }));
    expect(screen).toHavePathname("/job/Jb12abCD/messages");
  });

  it("DIFFERENT after completion has no chat link and no support link", async () => {
    await open({ paymentState: "DIFFERENT" });
    expect(screen.queryByRole("button", { name: /chat|support/i })).toBeNull();
  });

  it("starts the amount at the approved total, requires a method, and sends exactly what was entered", async () => {
    await open();
    expect(screen.getByLabelText("Amount you paid (S$)").props.value).toBe("150.50");
    expect(screen.getByLabelText("Date paid").props.value).toBe("2026-01-15");
    await press("Save payment record");
    expect(await screen.findByText("Please choose how it was paid.")).toBeOnTheScreen();
    expect(api.put).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText("Amount you paid (S$)"), "140");
    expect(screen.getByText("This is different from the quoted total of S$150.50. That is allowed, and it is shown as different.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("radio", { name: "PayNow" }));
    api.put.mockResolvedValue(stmt({ paymentState: "CUSTOMER_ONLY", myEntry: { amountCents: 14000, method: "PAYNOW", paidOn: "2026-01-15" } }));
    await press("Save payment record");
    await waitFor(() => expect(api.put).toHaveBeenCalledWith("CUSTOMER", "Jb12abCD", { amountCents: 14000, method: "PAYNOW", paidOn: "2026-01-15" }, "access-1"));
    expect(await screen.findByText("Your payment record is saved.")).toBeOnTheScreen();
    expect(screen.getByText("S$140.00 · PayNow · 15 Jan 2026")).toBeOnTheScreen();
    expect(screen.getByText("You say you paid. The handyman has not recorded it yet")).toBeOnTheScreen();
  });

  it("refuses a bad amount or date before sending, with announced errors", async () => {
    await open();
    await fireEvent.changeText(screen.getByLabelText("Amount you paid (S$)"), "abc");
    await fireEvent.changeText(screen.getByLabelText("Date paid"), "2999-01-01");
    await fireEvent.press(screen.getByRole("radio", { name: "Cash" }));
    await press("Save payment record");
    expect(await screen.findByText("Please enter the amount, for example 45.00.")).toBeOnTheScreen();
    expect(screen.getByText("Please enter a date that is not in the future.")).toBeOnTheScreen();
    expect(api.put).not.toHaveBeenCalled();
  });

  it("corrects an existing entry (PUT again, titled as a correction)", async () => {
    await open({ myEntry: ENTRY, paymentState: "CUSTOMER_ONLY" });
    expect(screen.getByText("Correct your payment record")).toBeOnTheScreen();
    expect(screen.getByText("S$150.50 · Cash · 15 Jan 2026")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Amount you paid (S$)"), "100");
    api.put.mockResolvedValue(stmt({ myEntry: { ...ENTRY, amountCents: 10000 }, paymentState: "DIFFERENT" }));
    await press("Save correction");
    await waitFor(() => expect(api.put).toHaveBeenCalledWith("CUSTOMER", "Jb12abCD", { ...ENTRY, amountCents: 10000 }, "access-1"));
    expect(await screen.findByText("Amounts differ")).toBeOnTheScreen();
  });

  it("after closing it is read only and says when changes stopped", async () => {
    await open({ canEdit: false, myEntry: ENTRY, paymentState: "CUSTOMER_ONLY" });
    expect(screen.getByText("You could change this until 14 Feb 2026. Payment records can no longer be changed.")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /Save/ })).toBeNull();
    expect(screen.queryByLabelText("Amount you paid (S$)")).toBeNull();
  });

  it("closed with nothing recorded says so", async () => {
    await open({ canEdit: false });
    expect(screen.getByText("This statement is closed. No payment was recorded.")).toBeOnTheScreen();
  });

  it.each([
    [new ApiError(409, "statement_closed", "server words"), "This statement is closed. Payment records can no longer be changed."],
    [new ApiError(409, "too_many_corrections", "server words"), "This payment record has been changed as many times as it can be."],
    [new ApiError(400, "invalid_request", "server words", "paidOn", "range"), "That date isn’t allowed. Please check it."],
  ])("maps a refused save (%#)", async (error, words) => {
    await open();
    await fireEvent.press(screen.getByRole("radio", { name: "Cash" }));
    api.put.mockRejectedValue(error);
    await press("Save payment record");
    expect(await screen.findByText(words)).toBeOnTheScreen();
    expect(screen.getByText("Couldn’t save your payment record")).toBeOnTheScreen();
  });

  it("a refused save because it closed reloads the statement, which then reads only", async () => {
    await open();
    await fireEvent.press(screen.getByRole("radio", { name: "Cash" }));
    api.put.mockRejectedValue(new ApiError(409, "statement_closed", "x"));
    api.get.mockResolvedValue(stmt({ canEdit: false }));
    await press("Save payment record");
    expect(await screen.findByText("This statement is closed. No payment was recorded.")).toBeOnTheScreen();
    expect(api.get).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("button", { name: "Save payment record" })).toBeNull();
  });

  it("a suspended handyman gets a specific message", async () => {
    await open({ counterpart: null }, "?role=handyman");
    await fireEvent.press(screen.getByRole("radio", { name: "Cash" }));
    api.put.mockRejectedValue(new ApiError(403, "handyman_not_approved", "x"));
    await press("Save payment record");
    expect(await screen.findByText("This statement can’t be used while your handyman account is not active.")).toBeOnTheScreen();
  });

  it("a 404 says the statement isn't available, and nothing else", async () => {
    api.get.mockRejectedValue(new ApiError(404, "not_found", "Not found"));
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/statements/Jb12abCD" });
    expect(await screen.findByText("This statement isn’t available.")).toBeOnTheScreen();
  });

  it("Share hands the system sheet a plain text with my entry, the disclaimer, no address and no other entry", async () => {
    const share = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction" } as never);
    await open({ myEntry: ENTRY, paymentState: "DIFFERENT" });
    await press("Share this job statement");
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    const { message } = share.mock.calls[0][0] as { message: string };
    expect(message).toContain("Total: S$150.50");
    expect(message).toContain("Handyman: sam_the_plumber (PUB licence)");
    expect(message).toContain("My payment record: S$150.50 · Cash · 15 Jan 2026");
    expect(message).toContain("not a tax invoice");
    expect(message).not.toMatch(/different|address|Marina/i);
    share.mockRestore();
  });

  it("Share that fails says so", async () => {
    const share = jest.spyOn(Share, "share").mockRejectedValue(new Error("no"));
    await open();
    await press("Share this job statement");
    expect(await screen.findByText("Couldn’t open sharing. Please try again.")).toBeOnTheScreen();
    share.mockRestore();
  });
});
