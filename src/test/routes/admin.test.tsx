// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// The user is signed in the real way: a saved refresh token is exchanged on launch (authApi.refresh is
// mocked), which is also what happens on a cold start from a deep link.
import { act, fireEvent, screen } from "@testing-library/react-native";
import { router } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import { adminApi, type AdminApplication } from "@/api/admin";
import { ApiError, CLIENT_ERROR } from "@/api/ApiError";
import { authApi, type ApiUser } from "@/api/auth";
import { tokenStore } from "@/auth/tokenStore";
import { tokens } from "@/test/authApiMock";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(() => Promise.resolve([])), apply: jest.fn() } }));
jest.mock("@/api/admin", () => ({
  ...jest.requireActual("@/api/admin"),
  adminApi: { applications: jest.fn(), application: jest.fn(), approve: jest.fn(), reject: jest.fn() },
}));
const auth = authApi as jest.Mocked<typeof authApi>;
const admin = adminApi as jest.Mocked<typeof adminApi>;

const ROW: AdminApplication = {
  id: "Ap12abCD",
  trade: "PLUMBER",
  licenceType: "PUB",
  licenceNo: "PUB-123",
  status: "PENDING",
  createdAt: "2026-12-03T09:02:03.004+08:00",
  hasDocument: true,
  rejectReason: null,
  reviewedAt: null,
  applicant: { id: "user0001", username: "tan_ah_kow" },
};
const row = (over: Partial<AdminApplication> = {}): AdminApplication => ({ ...ROW, ...over });
const ROW_NAME = "tan_ah_kow. Plumber · Applied 3 Dec 2026, 9:02am. Pending review";

async function signedIn(type: ApiUser["type"] = "ADMIN", id = "admin001") {
  await tokenStore.set("refresh-1");
  auth.refresh.mockResolvedValue(tokens({ user: { ...tokens().user, id, type } }));
}

const open = (initialUrl = "/admin") => renderRouter(appRoutes, { initialUrl });

beforeEach(async () => {
  jest.clearAllMocks();
  Object.values(auth).forEach((f) => f.mockReset());
  auth.listAddresses.mockResolvedValue([]);
  auth.logout.mockResolvedValue({ loggedOut: true });
  Object.values(admin).forEach((f) => f.mockReset());
  admin.applications.mockResolvedValue([ROW]);
  await tokenStore.clear();
});

describe("the Admin tab", () => {
  it("is not offered to a guest", async () => {
    await open("/");
    expect(await screen.findByRole("button", { name: "Profile" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Admin" })).toBeNull();
  });

  it.each(["CUSTOMER", "TECHNICIAN"] as const)("is not offered to a %s", async (type) => {
    await signedIn(type);
    await open("/profile");
    expect(await screen.findByRole("button", { name: "Log out" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Admin" })).toBeNull();
    expect(admin.applications).not.toHaveBeenCalled();
  });

  it("appears for an admin, loads nothing until opened, and goes on log-out", async () => {
    await signedIn();
    await open("/profile");
    expect(await screen.findByRole("button", { name: "Admin" })).toBeOnTheScreen();
    expect(admin.applications).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole("button", { name: "Admin" }));
    expect(screen).toHavePathname("/admin");
    expect(await screen.findByLabelText(ROW_NAME)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Profile" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Log out" }));
    expect(screen.queryByRole("button", { name: "Admin" })).toBeNull();
  });
});

describe("/admin", () => {
  it("asks a guest to log in, without calling the API", async () => {
    await open();
    expect(await screen.findByText("Log in to review handyman applications.")).toBeOnTheScreen();
    expect(admin.applications).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByRole("header", { name: "Log in to review handyman applications" })).toBeOnTheScreen();
  });

  it.each(["CUSTOMER", "TECHNICIAN"] as const)("tells a %s it is for admins, without calling the API", async (type) => {
    await signedIn(type);
    await open();
    expect(await screen.findByText("Only admin accounts can review applications.")).toBeOnTheScreen();
    expect(screen).toHavePathname("/admin");
    expect(admin.applications).not.toHaveBeenCalled();
  });

  it("keeps an admin who opens it from a link, and lists pending applications with the token", async () => {
    await signedIn();
    await open();
    expect(await screen.findByLabelText(ROW_NAME)).toBeOnTheScreen();
    expect(screen).toHavePathname("/admin");
    expect(screen.getByRole("radio", { name: "Pending", checked: true })).toBeOnTheScreen();
    expect(admin.applications).toHaveBeenCalledTimes(1);
    expect(admin.applications).toHaveBeenCalledWith("PENDING", "access-1", expect.anything());
    expect(screen.queryByText(/^Showing the/)).toBeNull();
  });

  it("reloads when the tab is opened again", async () => {
    await signedIn();
    await open();
    await screen.findByLabelText(ROW_NAME);
    await fireEvent.press(screen.getByRole("button", { name: "Home" }));
    admin.applications.mockResolvedValue([]);
    await fireEvent.press(screen.getByRole("button", { name: "Admin" }));
    expect(await screen.findByText("No pending applications.")).toBeOnTheScreen();
    expect(admin.applications).toHaveBeenCalledTimes(2);
  });

  it("ignores the late answer of a filter that has been left", async () => {
    await signedIn();
    await open();
    await screen.findByLabelText(ROW_NAME);
    let late!: (a: AdminApplication[]) => void;
    admin.applications.mockImplementationOnce(() => new Promise((resolve) => (late = resolve)));
    await fireEvent.press(screen.getByRole("radio", { name: "Approved" }));
    expect(screen.getByText("Loading applications…")).toBeOnTheScreen();
    expect(screen.queryByLabelText(ROW_NAME)).toBeNull();
    const signal = admin.applications.mock.calls[1][2]!;
    admin.applications.mockResolvedValueOnce([]);
    await fireEvent.press(screen.getByRole("radio", { name: "Rejected" }));
    expect(await screen.findByText("No rejected applications.")).toBeOnTheScreen();
    expect(signal.aborted).toBe(true);
    await act(async () => late([row({ status: "APPROVED" })]));
    expect(screen.getByText("No rejected applications.")).toBeOnTheScreen();
    expect(screen.queryByText("tan_ah_kow")).toBeNull();
    expect(admin.applications.mock.calls.map((c) => c[0])).toEqual(["PENDING", "APPROVED", "REJECTED"]);
  });

  it.each([
    ["PENDING", "Showing the 50 oldest pending applications. There may be more."],
    ["EXPIRED", "Showing the 50 newest expired applications. There may be more."],
  ])("says when the %s list is cut off at 50", async (status, note) => {
    await signedIn();
    admin.applications.mockResolvedValue(Array.from({ length: 50 }, (_, i) => row({ id: `Ap${String(i).padStart(6, "0")}` })));
    await open();
    if (status === "EXPIRED") await fireEvent.press(await screen.findByRole("radio", { name: "Expired" }));
    expect(await screen.findByText(note)).toBeOnTheScreen();
  });

  it("offers to try again after a failure", async () => {
    await signedIn();
    admin.applications.mockRejectedValueOnce(new ApiError(0, CLIENT_ERROR.network, "Can't reach HandySG."));
    await open();
    expect(await screen.findByText("Can't reach HandySG.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByLabelText(ROW_NAME)).toBeOnTheScreen();
  });

  it.each([
    ["forbidden_access", "Forbidden", "Your account doesn’t have admin access"],
    ["account_suspended", "This account has been suspended. Please contact support.", "This account has been suspended. Please contact support."],
  ])("on 403 %s drops what was shown and doesn't ask again", async (code, server, shown) => {
    await signedIn();
    await open();
    await screen.findByLabelText(ROW_NAME);
    admin.applications.mockRejectedValue(new ApiError(403, code, server));
    await fireEvent.press(screen.getByRole("radio", { name: "Approved" }));
    expect(await screen.findByText(shown)).toBeOnTheScreen();
    expect(screen.queryByText("tan_ah_kow")).toBeNull();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    expect(screen.queryByRole("radio")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Home" }));
    await fireEvent.press(screen.getByRole("button", { name: "Admin" }));
    expect(admin.applications).toHaveBeenCalledTimes(2);
  });

  it("shows another account none of the last admin's list", async () => {
    await signedIn();
    await open();
    await screen.findByLabelText(ROW_NAME);
    await fireEvent.press(screen.getByRole("button", { name: "Profile" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Log out" }));
    await act(async () => router.navigate("/admin"));
    expect(await screen.findByText("Log in to review handyman applications.")).toBeOnTheScreen();
    expect(screen.queryByText("tan_ah_kow")).toBeNull();
    expect(admin.applications).toHaveBeenCalledTimes(1);
  });
});
