// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// Staff support: the queue, a request's thread, replying and closing. Staff see a username and a role only.
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { adminApi } from "@/api/admin";
import { adminSupportApi, type AdminSupportDetail, type AdminSupportItem } from "@/api/adminSupport";
import { ApiError } from "@/api/ApiError";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { resetWork, signInHandyman } from "@/test/workSetup";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());
jest.mock("@/api/admin", () => ({ ...jest.requireActual("@/api/admin"), adminApi: { applications: jest.fn() } }));
jest.mock("@/api/adminSupport", () => ({ ...jest.requireActual("@/api/adminSupport"), adminSupportApi: { list: jest.fn(), get: jest.fn(), reply: jest.fn(), close: jest.fn() } }));
const api = adminSupportApi as jest.Mocked<typeof adminSupportApi>;

const AT = "2026-12-08T09:30:00+08:00";
const item = (over: Partial<AdminSupportItem> = {}): AdminSupportItem => ({
  id: "Sr12abCD", category: "PAYMENT_RECORD", status: "OPEN", user: { id: "Us000001", username: "tan_ah_kow" }, userRole: "CUSTOMER", jobId: null, jobTrade: null,
  createdAt: AT, waitingSince: AT, aged: false, priority: false, lastStaffReplyAt: null, closedAt: null, closedBy: null, ...over,
});
const detail = (over: Partial<AdminSupportDetail> = {}): AdminSupportDetail => ({ ...item(), messages: [{ id: "M1", author: "USER", mine: false, body: "The amounts differ.", at: AT }], ...over });

const press = async (name: string | RegExp) => fireEvent.press(await screen.findByRole("button", { name }));
const confirm = async (name: string) => {
  await waitFor(() => expect(screen.getByRole("button", { name })).toBeEnabled(), { timeout: CONFIRM_ARM_MS * 4 });
  await fireEvent.press(screen.getByRole("button", { name }));
};

beforeEach(async () => {
  await resetWork();
  await signInHandyman("ADMIN");
  Object.values(api).forEach((f) => (f as jest.Mock).mockReset());
  (adminApi.applications as jest.Mock).mockReset().mockResolvedValue([]);
  api.list.mockResolvedValue({ warningKey: "SUPPORT_NO_SENSITIVE_V1", items: [item()] });
  api.get.mockResolvedValue(detail());
});

describe("the Support section", () => {
  it("loads only when opened, then lists the queue with the username and role and nothing else", async () => {
    await renderRouter(appRoutes, { initialUrl: "/admin" });
    await screen.findByRole("radio", { name: "Support" });
    expect(api.list).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole("radio", { name: "Support" }));
    expect(await screen.findByRole("button", { name: /^A payment record\. tan_ah_kow \(customer\) · waiting since .*\. Open$/ })).toBeOnTheScreen();
    expect(api.list).toHaveBeenCalledWith("OPEN", "access-1", expect.anything());
    expect(screen.queryByText(/@|email/i)).toBeNull();
  });

  it("shows 'Waiting a long time' and a small 'Priority' tag only when the API says so", async () => {
    api.list.mockResolvedValue({
      warningKey: "x",
      items: [item({ id: "Sr000001", aged: true, priority: true }), item({ id: "Sr000002", category: "ACCOUNT", user: { id: "Us000002", username: "sam" }, userRole: "HANDYMAN" })],
    });
    await renderRouter(appRoutes, { initialUrl: "/admin" });
    await fireEvent.press(await screen.findByRole("radio", { name: "Support" }));
    expect(await screen.findByRole("button", { name: /^A payment record\..*Open\. Waiting a long time\. Priority$/ })).toBeOnTheScreen();
    expect(screen.getAllByText("Waiting a long time")).toHaveLength(1);
    expect(screen.getAllByText("Priority")).toHaveLength(1);
    expect(screen.getByRole("button", { name: /^My account\. sam \(handyman\)/ })).toBeOnTheScreen();
  });

  it("filters by status", async () => {
    await renderRouter(appRoutes, { initialUrl: "/admin" });
    await fireEvent.press(await screen.findByRole("radio", { name: "Support" }));
    await screen.findByRole("button", { name: /^A payment record/ });
    await fireEvent.press(screen.getByRole("radio", { name: "Closed" }));
    await waitFor(() => expect(api.list).toHaveBeenLastCalledWith("CLOSED", "access-1", expect.anything()));
  });

  it("says so when support is switched off (404)", async () => {
    api.list.mockRejectedValue(new ApiError(404, "support_disabled", "Not found"));
    await renderRouter(appRoutes, { initialUrl: "/admin" });
    await fireEvent.press(await screen.findByRole("radio", { name: "Support" }));
    expect(await screen.findByText("Support requests are switched off.")).toBeOnTheScreen();
  });

  it("a non-admin gets nothing and no request is made", async () => {
    await signInHandyman("CUSTOMER");
    await renderRouter(appRoutes, { initialUrl: "/admin/support/Sr12abCD" });
    expect(await screen.findByText("Only admin accounts can review applications.")).toBeOnTheScreen();
    expect(api.get).not.toHaveBeenCalled();
  });
});

describe("a support request for staff", () => {
  it("shows the thread with the user's username, HandySG support for staff words, and the personal-data caution", async () => {
    api.get.mockResolvedValue(detail({ status: "REPLIED", aged: true, messages: [detail().messages[0], { id: "M2", author: "STAFF", mine: false, body: "Checked, thanks.", at: AT }] }));
    await renderRouter(appRoutes, { initialUrl: "/admin/support/Sr12abCD" });
    expect(await screen.findByLabelText(/^tan_ah_kow, .*: The amounts differ\.$/)).toBeOnTheScreen();
    expect(screen.getByLabelText(/^HandySG support, .*: Checked, thanks\.$/)).toBeOnTheScreen();
    expect(screen.getByText(/Treat everything here as personal data/)).toBeOnTheScreen();
    expect(screen.getByText("Waiting a long time")).toBeOnTheScreen();
    expect(api.get).toHaveBeenCalledWith("Sr12abCD", "access-1", expect.anything());
  });

  it("replies with the text as typed, clears the box and shows the answer", async () => {
    api.reply.mockResolvedValue(detail({ status: "REPLIED", messages: [detail().messages[0], { id: "M2", author: "STAFF", mine: false, body: "We have fixed it.", at: AT }] }));
    await renderRouter(appRoutes, { initialUrl: "/admin/support/Sr12abCD" });
    await press("Send reply");
    expect(await screen.findByText("Please write a reply.")).toBeOnTheScreen();
    expect(api.reply).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText("Your reply"), "  We have fixed it. ");
    await press("Send reply");
    await waitFor(() => expect(api.reply).toHaveBeenCalledWith("Sr12abCD", "We have fixed it.", "access-1"));
    expect(await screen.findByLabelText(/^HandySG support, .*: We have fixed it\.$/)).toBeOnTheScreen();
    expect(screen.getByLabelText("Your reply").props.value).toBe("");
  });

  it("closing asks first and is sent only after the confirmation; a closed request has no reply box", async () => {
    api.close.mockResolvedValue(detail({ status: "CLOSED", closedBy: "STAFF", closedAt: AT }));
    await renderRouter(appRoutes, { initialUrl: "/admin/support/Sr12abCD" });
    await press("Close request");
    expect(await screen.findByText("Close this request?")).toBeOnTheScreen();
    await press("Not yet");
    expect(api.close).not.toHaveBeenCalled();
    await press("Close request");
    await confirm("Yes, close it");
    await waitFor(() => expect(api.close).toHaveBeenCalledWith("Sr12abCD", "access-1"));
    expect(await screen.findByText("This request is closed. It can’t be answered.")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Your reply")).toBeNull();
  });

  it("a reply to a request closed meanwhile reloads it and shows it closed", async () => {
    api.reply.mockRejectedValue(new ApiError(409, "support_closed", "Server words"));
    await renderRouter(appRoutes, { initialUrl: "/admin/support/Sr12abCD" });
    await fireEvent.changeText(await screen.findByLabelText("Your reply"), "Hello");
    api.get.mockResolvedValue(detail({ status: "CLOSED", closedBy: "SELF", closedAt: AT }));
    await press("Send reply");
    expect(await screen.findByText("This request is closed. It can’t be answered.")).toBeOnTheScreen();
    await waitFor(() => expect(api.get).toHaveBeenCalledTimes(2));
  });

  it("a reply the server refuses for its text (400) gets a clear message", async () => {
    api.reply.mockRejectedValue(new ApiError(400, "validation_error", "text: invalid"));
    await renderRouter(appRoutes, { initialUrl: "/admin/support/Sr12abCD" });
    await fireEvent.changeText(await screen.findByLabelText("Your reply"), "Hello");
    await press("Send reply");
    expect(await screen.findByText(/Your reply wasn’t accepted/)).toBeOnTheScreen();
  });

  it("an account that was deleted shows no text and cannot be answered", async () => {
    api.get.mockResolvedValue(detail({ status: "CLOSED", user: null, messages: [] }));
    await renderRouter(appRoutes, { initialUrl: "/admin/support/Sr12abCD" });
    expect(await screen.findByText("Removed: the person deleted their account.")).toBeOnTheScreen();
    expect(screen.getByText("Account deleted (customer)")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Your reply")).toBeNull();
    await act(async () => {});
  });
});
