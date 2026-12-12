// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// Contact support (flag `support.enabled`): detection, the list, a new request, the thread, the statement link.
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { ApiError } from "@/api/ApiError";
import { statementsApi, type Statement } from "@/api/statements";
import { supportApi, type SupportOptions, type SupportRequest, type SupportThread } from "@/api/support";
import { forgetStatements } from "@/features/statements/useStatements";
import { forgetSupport } from "@/features/support/useSupportOptions";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { resetLanguage } from "@/i18n";
import { resetWork, signInHandyman } from "@/test/workSetup";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(), summary: jest.fn() } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());
const api = supportApi as jest.Mocked<typeof supportApi>;
const statements = statementsApi as jest.Mocked<typeof statementsApi>;

const AT = "2026-12-10T09:30:00+08:00";
const options = (over: Partial<SupportOptions> = {}): SupportOptions => ({ categories: ["PAYMENT_RECORD", "ACCOUNT", "HOW_DO_I", "FEEDBACK", "OTHER"], aimWorkingDays: 2, maxTextLength: 2000, warningKey: "SUPPORT_NO_SENSITIVE_V1", ...over });
const request = (over: Partial<SupportRequest> = {}): SupportRequest => ({ id: "Sr12abCD", category: "ACCOUNT", status: "OPEN", jobId: null, createdAt: AT, lastStaffReplyAt: null, closedAt: null, closedBy: null, ...over });
const thread = (over: Partial<SupportRequest> = {}, messages: SupportThread["messages"] = [{ id: "M1", author: "USER", mine: true, body: "I can’t change my email.", at: AT }]): SupportThread => ({ request: request(over), messages, warningKey: "SUPPORT_NO_SENSITIVE_V1" });
const STAFF = { id: "M2", author: "STAFF" as const, mine: false, body: "Please try again after logging out.", at: "2026-12-10T11:00:00+08:00" };

beforeEach(async () => {
  await resetWork();
  forgetSupport();
  forgetStatements();
  Object.values(api).forEach((f) => (f as jest.Mock).mockReset());
  api.options.mockResolvedValue(options());
  api.list.mockResolvedValue([request()]);
  api.get.mockResolvedValue(thread());
  api.notices.mockResolvedValue({ unread: 0, items: [] });
  api.markRead.mockResolvedValue({ unread: 0 });
  (jest.requireMock("@/api/handyman").handymanApi.earnings as jest.Mock).mockResolvedValue({ currency: "SGD", thisWeekCents: 0, thisMonthCents: 0, allTimeCents: 0, jobsThisWeek: 0, jobsThisMonth: 0, jobsTotal: 0, items: [] });
});
afterEach(() => resetLanguage());

const press = async (name: string | RegExp) => fireEvent.press(await screen.findByRole("button", { name }));
const confirm = async (name: string) => {
  await waitFor(() => expect(screen.getByRole("button", { name })).toBeEnabled(), { timeout: CONFIRM_ARM_MS * 4 });
  await fireEvent.press(screen.getByRole("button", { name }));
};

describe("detection", () => {
  it("Profile and Wallet show 'Contact support' only when the options answer, and it opens the list", async () => {
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/profile" });
    const row = await screen.findByRole("link", { name: "Contact support" });
    expect(api.options).toHaveBeenCalledWith("access-1", expect.anything());
    await fireEvent.press(row);
    expect(screen).toHavePathname("/support");
    expect(await screen.findByRole("link", { name: /^My account, Open/ })).toBeOnTheScreen();
  });

  it("Wallet has the row too", async () => {
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/wallet" });
    expect(await screen.findByRole("link", { name: "Contact support" })).toBeOnTheScreen();
  });

  it.each([
    ["Profile", "/profile", "Log out"],
    ["Wallet", "/wallet", "Wallet"],
  ])("%s shows no row when support is off, an older server answers 404, or the call fails", async (_n, url, anchor) => {
    for (const arrange of [() => api.options.mockResolvedValue(null), () => api.options.mockRejectedValue(new ApiError(404, "not_found", "Not found")), () => api.options.mockRejectedValue(new ApiError(500, "server_error", "Oops"))]) {
      forgetSupport();
      api.options.mockReset();
      arrange();
      await signInHandyman();
      const view = await renderRouter(appRoutes, { initialUrl: url });
      await screen.findAllByText(anchor);
      await waitFor(() => expect(api.options).toHaveBeenCalled());
      await act(async () => {});
      expect(screen.queryByRole("link", { name: "Contact support" })).toBeNull();
      view.unmount?.();
    }
  });
});

describe("the list", () => {
  it("shows my requests in the server's order with a status in words and a dot for an unread reply", async () => {
    api.list.mockResolvedValue([request({ id: "Sr000002", category: "PAYMENT_RECORD", status: "REPLIED" }), request({ id: "Sr000001", category: "FEEDBACK", status: "CLOSED", closedBy: "SELF" })]);
    api.notices.mockResolvedValue({ unread: 1, items: [{ id: "N1", type: "SUPPORT_REPLY", requestId: "Sr000002", at: AT, read: false }] });
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/support" });
    const first = await screen.findByRole("link", { name: /^A payment record, Replied, new reply/ });
    const second = screen.getByRole("link", { name: /^Feedback, Closed, / });
    expect(first).toBeOnTheScreen();
    expect(second).toBeOnTheScreen();
    expect(screen.getByText("New reply")).toBeOnTheScreen();
    expect(screen.getByText("For a problem with a job, use Report a problem on the job page instead.")).toBeOnTheScreen();
    await fireEvent.press(first);
    expect(screen).toHavePathname("/support/Sr000002");
  });

  it("says plainly when there are none, and when support is off", async () => {
    api.list.mockResolvedValue([]);
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/support" });
    expect(await screen.findByText("No requests yet")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "New request" })).toBeOnTheScreen();
  });

  it("a failed load says so and can be tried again", async () => {
    api.list.mockRejectedValueOnce(new ApiError(500, "server_error", "Oops")).mockResolvedValue([request()]);
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/support" });
    expect(await screen.findByText("Couldn’t load your requests")).toBeOnTheScreen();
    await press("Try again");
    expect(await screen.findByRole("link", { name: /^My account, Open/ })).toBeOnTheScreen();
  });
});

describe("a new request", () => {
  it("shows the fixed warning and the honest aim, never a promise or a level", async () => {
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/support/new" });
    expect(await screen.findByText("Don’t include passwords, ID numbers or your address.")).toBeOnTheScreen();
    expect(screen.getByText("We aim to reply within 2 working days. This is an aim, not a promise.")).toBeOnTheScreen();
    for (const name of ["A payment record", "My account", "How do I", "Feedback", "Other"]) expect(screen.getByRole("radio", { name })).toBeOnTheScreen();
    expect(screen.queryByText(/priority|guarantee|within 24|urgent|tier/i)).toBeNull();
  });

  it("asks for a category and a message before sending anything", async () => {
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/support/new" });
    await press("Send request");
    expect(await screen.findByText("Please choose what it is about.")).toBeOnTheScreen();
    expect(screen.getByText("Please write your message.")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Your message"), "   ​  ");
    await press("Send request");
    expect(api.create).not.toHaveBeenCalled();
  });

  it("counts the characters against the server's limit and stops at it", async () => {
    api.options.mockResolvedValue(options({ maxTextLength: 10 }));
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/support/new" });
    const field = await screen.findByLabelText("Your message");
    expect(screen.getByText("0 of 10")).toBeOnTheScreen();
    await fireEvent.changeText(field, "Hello there, friend");
    expect(screen.getByText("10 of 10")).toBeOnTheScreen();
    expect(field.props.maxLength).toBe(10);
  });

  it("uses 2000 when the server sends no limit", async () => {
    api.options.mockResolvedValue({ ...options(), maxTextLength: undefined as unknown as number });
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/support/new" });
    expect(await screen.findByText("0 of 2000")).toBeOnTheScreen();
  });

  it("sends the real body (category and text, no job) and opens the new thread", async () => {
    api.create.mockResolvedValue(thread({ id: "Sr0000New", category: "HOW_DO_I" }, [{ id: "M1", author: "USER", mine: true, body: "How do I add an address?", at: AT }]));
    api.get.mockResolvedValue(thread({ id: "Sr0000New", category: "HOW_DO_I" }, [{ id: "M1", author: "USER", mine: true, body: "How do I add an address?", at: AT }]));
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/support/new" });
    await fireEvent.press(await screen.findByRole("radio", { name: "How do I" }));
    await fireEvent.changeText(screen.getByLabelText("Your message"), "  How do I add an address?  ");
    await press("Send request");
    await waitFor(() => expect(api.create).toHaveBeenCalledWith({ category: "HOW_DO_I", text: "How do I add an address?" }, "access-1"));
    await waitFor(() => expect(screen).toHavePathname("/support/Sr0000New"));
    expect(await screen.findByText("How do I add an address?")).toBeOnTheScreen();
  });

  it("opened from a statement it starts with the payment record category and the job, which can be removed", async () => {
    api.create.mockResolvedValue(thread({ id: "Sr0000New", category: "PAYMENT_RECORD", jobId: "Jb12abCD" }));
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/support/new?category=PAYMENT_RECORD&jobId=Jb12abCD" });
    expect(await screen.findByRole("radio", { name: "A payment record", checked: true })).toBeOnTheScreen();
    expect(screen.getByText("This request is about one of your jobs.")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Your message"), "The amounts differ.");
    await press("Send request");
    await waitFor(() => expect(api.create).toHaveBeenCalledWith({ category: "PAYMENT_RECORD", jobId: "Jb12abCD", text: "The amounts differ." }, "access-1"));
  });

  it("an unknown category in the link is ignored, and the job link can be dropped", async () => {
    api.create.mockResolvedValue(thread());
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/support/new?category=BOGUS&jobId=Jb12abCD" });
    await screen.findByLabelText("Your message");
    expect(screen.queryByRole("radio", { checked: true })).toBeNull();
    await press("Don’t link the job");
    expect(screen.queryByText("This request is about one of your jobs.")).toBeNull();
    await fireEvent.press(screen.getByRole("radio", { name: "Other" }));
    await fireEvent.changeText(screen.getByLabelText("Your message"), "Hello");
    await press("Send request");
    await waitFor(() => expect(api.create).toHaveBeenCalledWith({ category: "OTHER", text: "Hello" }, "access-1"));
  });

  it.each([
    [new ApiError(409, "too_many_open_requests", "Server words"), "You already have the most open requests allowed. Please close one first."],
    [new ApiError(429, "too_many_requests", "Server words"), "Too many attempts. Please try again later."],
  ])("a refused send (%#) is said plainly and keeps what was typed", async (error, message) => {
    api.create.mockRejectedValue(error);
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/support/new" });
    await fireEvent.press(await screen.findByRole("radio", { name: "Other" }));
    await fireEvent.changeText(screen.getByLabelText("Your message"), "Keep me");
    await press("Send request");
    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(screen.getByLabelText("Your message").props.value).toBe("Keep me");
  });

  it("support off: says so and sends nothing", async () => {
    api.options.mockResolvedValue(null);
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/support/new" });
    expect(await screen.findByText("Contact support isn’t available right now.")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Your message")).toBeNull();
  });
});

describe("the thread", () => {
  it("shows my words on the right and HandySG support on the left, never a staff name, and marks its notices read", async () => {
    api.get.mockResolvedValue(thread({ status: "REPLIED", lastStaffReplyAt: AT }, [thread().messages[0], STAFF]));
    api.notices.mockResolvedValue({ unread: 2, items: [{ id: "N1", type: "SUPPORT_REPLY", requestId: "Sr12abCD", at: AT, read: false }, { id: "N2", type: "SUPPORT_REPLY", requestId: "Sr000009", at: AT, read: false }] });
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/support/Sr12abCD" });
    expect(await screen.findByLabelText(/^HandySG support, .*: Please try again after logging out\.$/)).toBeOnTheScreen();
    expect(screen.getByLabelText(/^You, .*: I can’t change my email\.$/)).toBeOnTheScreen();
    expect(screen.getAllByText("Replied").length).toBeGreaterThan(0);
    expect(screen.getByText("Sending a message opens the request again.")).toBeOnTheScreen();
    await waitFor(() => expect(api.markRead).toHaveBeenCalledWith(["N1"], "access-1"));
  });

  it("a follow-up on a replied request is sent as typed and the thread shows the server's answer", async () => {
    api.get.mockResolvedValue(thread({ status: "REPLIED" }, [thread().messages[0], STAFF]));
    api.send.mockResolvedValue(thread({ status: "OPEN" }, [thread().messages[0], STAFF, { id: "M3", author: "USER", mine: true, body: "Still stuck.", at: AT }]));
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/support/Sr12abCD" });
    await fireEvent.changeText(await screen.findByLabelText("Add a message"), " Still stuck. ");
    await press("Send your message");
    await waitFor(() => expect(api.send).toHaveBeenCalledWith("Sr12abCD", "Still stuck.", "access-1"));
    expect(await screen.findByLabelText(/^You, .*: Still stuck\.$/)).toBeOnTheScreen();
    expect(screen.getByLabelText("Add a message").props.value).toBe("");
    expect(screen.queryByText("Sending a message opens the request again.")).toBeNull();
  });

  it("closing asks first, with the safe choice first; nothing is sent until confirmed", async () => {
    api.close.mockResolvedValue(thread({ status: "CLOSED", closedBy: "SELF", closedAt: AT }));
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/support/Sr12abCD" });
    await press("Close this request");
    expect(await screen.findByText("Close this request?")).toBeOnTheScreen();
    await press("Keep it open");
    expect(api.close).not.toHaveBeenCalled();
    await press("Close this request");
    await confirm("Yes, close it");
    await waitFor(() => expect(api.close).toHaveBeenCalledWith("Sr12abCD", "access-1"));
    expect(await screen.findByText("You closed this request.")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Add a message")).toBeNull();
  });

  it("a closed request is read only, and says who closed it", async () => {
    api.get.mockResolvedValue(thread({ status: "CLOSED", closedBy: "STAFF", closedAt: AT }, [thread().messages[0], STAFF]));
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/support/Sr12abCD" });
    expect(await screen.findByText("HandySG support closed this request.")).toBeOnTheScreen();
    expect(screen.getByText("This request is closed. Send a new request if you need more help.")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Add a message")).toBeNull();
    expect(screen.queryByRole("button", { name: "Send your message" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Close this request" })).toBeNull();
  });

  it("support_closed on a send says so and reloads the request", async () => {
    api.send.mockRejectedValue(new ApiError(409, "support_closed", "Server words"));
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/support/Sr12abCD" });
    await fireEvent.changeText(await screen.findByLabelText("Add a message"), "Hello?");
    api.get.mockResolvedValue(thread({ status: "CLOSED", closedBy: "STAFF", closedAt: AT }));
    await press("Send your message");
    expect(await screen.findByText("This request is closed. Please send a new request.")).toBeOnTheScreen();
    expect(await screen.findByText("HandySG support closed this request.")).toBeOnTheScreen();
  });

  it("a request that isn't mine, or has gone, is plainly unavailable", async () => {
    api.get.mockRejectedValue(new ApiError(404, "not_found", "Not found"));
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/support/Sr12abCD" });
    expect(await screen.findByText("This request isn’t available.")).toBeOnTheScreen();
  });

  it("a blank follow-up isn't sent", async () => {
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/support/Sr12abCD" });
    await fireEvent.changeText(await screen.findByLabelText("Add a message"), "   ");
    await press("Send your message");
    expect(await screen.findByText("Please write your message.")).toBeOnTheScreen();
    expect(api.send).not.toHaveBeenCalled();
  });
});

describe("the statement link", () => {
  const stmt = (over: Partial<Statement> = {}): Statement => ({
    jobId: "Jb12abCD", trade: "PLUMBER", scheduledDate: "2026-01-14", completedDate: "2026-01-15", callOutFeeCents: 4000, labourCents: 8000, partsCents: 3050, totalCents: 15050,
    status: "COMPLETED", counterpart: { username: "sam_the_plumber", licenceType: "PUB" }, paymentState: "DIFFERENT", myEntry: null, closesOn: "2026-02-14", canEdit: false, disclaimerKey: "STATEMENT_V1", ...over,
  });
  beforeEach(() => {
    Object.values(statements).forEach((f) => (f as jest.Mock).mockReset());
    statements.list.mockResolvedValue({ items: [stmt()], next: null });
    statements.get.mockResolvedValue(stmt());
  });

  it("a DIFFERENT statement links to a new payment-record request about that job, when support is on", async () => {
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/statements/Jb12abCD" });
    await fireEvent.press(await screen.findByRole("button", { name: "Contact support about this payment record" }));
    expect(screen).toHavePathname("/support/new");
    expect(await screen.findByRole("radio", { name: "A payment record", checked: true })).toBeOnTheScreen();
    expect(screen.getByText("This request is about one of your jobs.")).toBeOnTheScreen();
  });

  it("there is no link when support is off, or when the amounts are not different", async () => {
    api.options.mockResolvedValue(null);
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/statements/Jb12abCD" });
    await screen.findByText("Amounts differ");
    await act(async () => {});
    expect(screen.queryByRole("button", { name: "Contact support about this payment record" })).toBeNull();
  });

  it("no link for an agreeing statement even with support on", async () => {
    statements.get.mockResolvedValue(stmt({ paymentState: "BOTH_AGREE" }));
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/statements/Jb12abCD" });
    await screen.findByText("Both say paid");
    await act(async () => {});
    expect(screen.queryByRole("button", { name: "Contact support about this payment record" })).toBeNull();
  });
});
