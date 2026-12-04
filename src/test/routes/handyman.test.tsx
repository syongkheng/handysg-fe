// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// The user is signed in the real way: a saved refresh token is exchanged on launch (authApi.refresh is
// mocked), so the screen's getAccessToken() returns "access-1" and we can check it is sent.
import { fireEvent, screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { ApiError } from "@/api/ApiError";
import { authApi, type ApiUser } from "@/api/auth";
import { handymanApi, type HandymanApplication } from "@/api/handyman";
import { tokenStore } from "@/auth/tokenStore";
import { clearHandymanCache } from "@/features/handyman/useHandymanApplication";
import { tokens } from "@/test/authApiMock";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { application: jest.fn(), apply: jest.fn() } }));
const auth = authApi as jest.Mocked<typeof authApi>;
const handyman = handymanApi as jest.Mocked<typeof handymanApi>;

const PENDING: HandymanApplication = {
  id: "Ap12abCD",
  trade: "PLUMBER",
  licenceType: "PUB",
  licenceNo: "ABC-123",
  status: "PENDING",
  createdAt: "2026-12-03T09:02:03.004+08:00",
  hasDocument: true,
  rejectReason: null,
  reviewedAt: null,
  canReapply: false,
};
const application = (over: Partial<HandymanApplication> = {}): HandymanApplication => ({ ...PENDING, ...over });
const REJECTED = application({ status: "REJECTED", rejectReason: "The photo is too blurry to read.", reviewedAt: "2026-12-04T10:00:00.000+08:00", canReapply: true });

async function signedIn(type: ApiUser["type"] = "CUSTOMER") {
  await tokenStore.set("refresh-1");
  auth.refresh.mockResolvedValue(tokens({ user: { ...tokens().user, type } }));
}

const open = () => renderRouter(appRoutes, { initialUrl: "/handyman" });

beforeEach(async () => {
  jest.clearAllMocks();
  Object.values(auth).forEach((f) => f.mockReset());
  auth.listAddresses.mockResolvedValue([]);
  Object.values(handyman).forEach((f) => f.mockReset());
  clearHandymanCache();
  await tokenStore.clear();
});

describe("/handyman", () => {
  it("asks a guest to log in, without calling the API", async () => {
    await open();
    expect(await screen.findByText("Log in to apply to be a handyman.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Log in" }));
    expect(screen).toHavePathname("/login");
    expect(await screen.findByRole("header", { name: "Log in to apply to be a handyman" })).toBeOnTheScreen();
    expect(handyman.application).not.toHaveBeenCalled();
  });

  it.each(["TECHNICIAN", "ADMIN"] as const)("tells a %s account that only customers can apply, without calling the API", async (type) => {
    await signedIn(type);
    await open();
    expect(await screen.findByText("Only customer accounts can apply to be a handyman.")).toBeOnTheScreen();
    expect(handyman.application).not.toHaveBeenCalled();
  });

  it("shows a pending application with its details, and goes back to Profile", async () => {
    await signedIn();
    handyman.application.mockResolvedValue(PENDING);
    await open();
    expect(await screen.findByText("Pending review")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Handyman application" })).toBeOnTheScreen();
    expect(screen.getByText("HandySG will review your application.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Trade: Plumber")).toBeOnTheScreen();
    expect(screen.getByLabelText("PUB licence number: ABC-123")).toBeOnTheScreen();
    expect(screen.getByLabelText("Date applied: 3 Dec 2026, 9:02am")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Apply again" })).toBeNull();
    expect(handyman.application).toHaveBeenCalledWith("access-1", expect.anything());
    await fireEvent.press(screen.getByRole("button", { name: "Back to Profile" }));
    expect(screen).toHavePathname("/profile");
  });

  it.each([
    ["APPROVED", "Approved"],
    ["EXPIRED", "Expired"],
  ] as const)("shows %s in words, without the pending line", async (status, label) => {
    await signedIn();
    handyman.application.mockResolvedValue(application({ status }));
    await open();
    expect(await screen.findByText(label)).toBeOnTheScreen();
    expect(screen.queryByText("HandySG will review your application.")).toBeNull();
    expect(screen.queryByText("Reason")).toBeNull();
  });

  it("shows why an application was rejected", async () => {
    await signedIn();
    handyman.application.mockResolvedValue(REJECTED);
    await open();
    expect(await screen.findByText("Rejected")).toBeOnTheScreen();
    expect(screen.getByLabelText("Reason: The photo is too blurry to read.")).toBeOnTheScreen();
  });

  it("leaves the reason out when a rejection has none", async () => {
    await signedIn();
    handyman.application.mockResolvedValue({ ...REJECTED, rejectReason: null });
    await open();
    expect(await screen.findByText("Rejected")).toBeOnTheScreen();
    expect(screen.queryByText("Reason")).toBeNull();
  });

  it("shows no licence line for a locksmith", async () => {
    await signedIn();
    handyman.application.mockResolvedValue(application({ trade: "LOCKSMITH", licenceType: "NONE", licenceNo: null, hasDocument: false }));
    await open();
    expect(await screen.findByLabelText("Trade: Locksmith")).toBeOnTheScreen();
    expect(screen.queryByText(/licence number/)).toBeNull();
  });

  it("shows a load failure with Try again, then the application", async () => {
    await signedIn();
    handyman.application.mockRejectedValueOnce(new ApiError(0, "network_error", "Can't reach HandySG. Check your connection and try again."));
    await open();
    expect(await screen.findByText("Couldn’t load your application")).toBeOnTheScreen();
    expect(screen.getByText("Can't reach HandySG. Check your connection and try again.")).toBeOnTheScreen();
    handyman.application.mockResolvedValue(PENDING);
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Pending review")).toBeOnTheScreen();
    expect(screen.queryByText("Couldn’t load your application")).toBeNull();
  });
});
