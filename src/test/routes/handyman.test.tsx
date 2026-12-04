// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// The user is signed in the real way: a saved refresh token is exchanged on launch (authApi.refresh is
// mocked), so the screen's getAccessToken() returns "access-1" and we can check it is sent.
import { act, fireEvent, screen } from "@testing-library/react-native";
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

const trade = (name: "Plumber" | "Electrician" | "Locksmith") => screen.getByRole("radio", { name: new RegExp(`^${name}\\.`) });
const submit = () => fireEvent.press(screen.getByRole("button", { name: "Submit application" }));
const LOCKSMITH = application({ trade: "LOCKSMITH", licenceType: "NONE", licenceNo: null, hasDocument: false });

async function openForm(current: HandymanApplication | null = null) {
  await signedIn();
  handyman.application.mockResolvedValue(current);
  await open();
  if (current) await fireEvent.press(await screen.findByRole("button", { name: "Apply again" }));
  await screen.findByRole("button", { name: "Submit application" });
}

describe("/handyman application form", () => {
  it("offers exactly the three trades, none picked", async () => {
    await openForm();
    expect(screen.getByRole("header", { name: "Apply to be a handyman" })).toBeOnTheScreen();
    expect(screen.getAllByRole("radio")).toHaveLength(3);
    for (const name of ["Plumber", "Electrician", "Locksmith"] as const) expect(trade(name)).not.toBeChecked();
    expect(screen.queryByLabelText(/licence number/)).toBeNull();
  });

  it("asks for a trade before sending anything, and clears that message once one is picked", async () => {
    await openForm();
    await submit();
    expect(screen.getByText("Choose a trade.")).toBeOnTheScreen();
    await fireEvent.press(trade("Locksmith"));
    expect(screen.queryByText("Choose a trade.")).toBeNull();
    expect(handyman.apply).not.toHaveBeenCalled();
  });

  it("asks plumbers for a PUB number and electricians for an EMA one, and locksmiths for none", async () => {
    await openForm();
    await fireEvent.press(trade("Plumber"));
    expect(screen.getByLabelText("PUB licence number")).toBeOnTheScreen();
    await submit();
    expect(screen.getByText("Enter your PUB licence number.")).toBeOnTheScreen();
    await fireEvent.press(trade("Electrician"));
    expect(screen.queryByText("Enter your PUB licence number.")).toBeNull();
    expect(screen.getByLabelText("EMA licence number")).toBeOnTheScreen();
    await fireEvent.press(trade("Locksmith"));
    expect(screen.queryByLabelText(/licence number/)).toBeNull();
    expect(handyman.apply).not.toHaveBeenCalled();
  });

  it("reports a blank or too long number without cutting it", async () => {
    await openForm();
    await fireEvent.press(trade("Electrician"));
    const field = screen.getByLabelText("EMA licence number");
    await fireEvent.changeText(field, "   ");
    await submit();
    expect(screen.getByText("Enter your EMA licence number.")).toBeOnTheScreen();
    await fireEvent.changeText(field, "A".repeat(65));
    expect(screen.queryByText("Enter your EMA licence number.")).toBeNull();
    await submit();
    expect(screen.getByText("Use 64 characters or fewer.")).toBeOnTheScreen();
    expect(field.props.value).toHaveLength(65);
    expect(field.props.maxLength).toBeUndefined();
    expect(handyman.apply).not.toHaveBeenCalled();
  });

  it("sends a locksmith's trade only, then shows the pending application", async () => {
    await openForm();
    handyman.apply.mockResolvedValue(LOCKSMITH);
    await fireEvent.press(trade("Plumber"));
    await fireEvent.changeText(screen.getByLabelText("PUB licence number"), "typed-earlier");
    await fireEvent.press(trade("Locksmith"));
    await submit();
    expect(handyman.apply).toHaveBeenCalledTimes(1);
    expect(handyman.apply).toHaveBeenCalledWith({ trade: "LOCKSMITH" }, "access-1");
    expect(await screen.findByText("Pending review")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Submit application" })).toBeNull();
    expect(screen.queryByText(/licence number/)).toBeNull();
  });

  it("can't be sent twice while the request is running", async () => {
    await openForm();
    let answer: (a: HandymanApplication) => void = () => {};
    handyman.apply.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await fireEvent.press(trade("Locksmith"));
    await submit();
    expect(screen.getByRole("button", { name: "Submit application" })).toBeBusy();
    await submit();
    expect(handyman.apply).toHaveBeenCalledTimes(1);
    await act(async () => answer(LOCKSMITH));
    expect(await screen.findByText("Pending review")).toBeOnTheScreen();
  });

  it.each([
    ["a network error", new ApiError(0, "network_error", "Can't reach HandySG. Check your connection and try again."), "Can't reach HandySG. Check your connection and try again."],
    ["too many requests", new ApiError(429, "too_many_requests", "Too many requests."), "Too many attempts. Wait a few minutes and try again."],
    ["no file storage", new ApiError(503, "storage_unavailable", "File uploads and downloads aren't available right now"), "File uploads and downloads aren't available right now"],
    ["a refused account type", new ApiError(403, "forbidden_access", "Forbidden"), "Only customer accounts can apply to be a handyman."],
    ["an unnamed bad request", new ApiError(400, "invalid_request", "Invalid request"), "HandySG couldn’t accept your application. Check your details and try again."],
  ])("shows %s in a notice, keeps the choice and lets them send again", async (_what, error, message) => {
    await openForm();
    handyman.apply.mockRejectedValueOnce(error).mockResolvedValue(LOCKSMITH);
    await fireEvent.press(trade("Locksmith"));
    await submit();
    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(trade("Locksmith")).toBeChecked();
    await submit();
    expect(await screen.findByText("Pending review")).toBeOnTheScreen();
  });

  it("puts a refused trade under the trades, in plain words", async () => {
    await openForm();
    handyman.apply.mockRejectedValue(new ApiError(400, "invalid_request_trade", "Invalid format - trade", "trade", "format"));
    await fireEvent.press(trade("Locksmith"));
    await submit();
    expect(await screen.findByText("Choose a trade.")).toBeOnTheScreen();
    expect(screen.queryByText(/Invalid format/)).toBeNull();
  });

  it("shows the existing application after a 409", async () => {
    await openForm();
    handyman.apply.mockRejectedValue(new ApiError(409, "conflict", "You have already applied to be a handyman"));
    handyman.application.mockResolvedValue(PENDING);
    await fireEvent.press(trade("Locksmith"));
    await submit();
    expect(await screen.findByText("Pending review")).toBeOnTheScreen();
    expect(screen.getByText("You have already applied to be a handyman")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Submit application" })).toBeNull();
  });

  it("shows the load error, not the form, if the application can't be loaded after a 409", async () => {
    await openForm();
    handyman.apply.mockRejectedValue(new ApiError(409, "conflict", "You have already applied to be a handyman"));
    handyman.application.mockRejectedValue(new ApiError(0, "network_error", "offline"));
    await fireEvent.press(trade("Locksmith"));
    await submit();
    expect(await screen.findByText("Couldn’t load your application")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Try again" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Submit application" })).toBeNull();
  });

  it("lets a rejected applicant apply again, with their trade and number filled in", async () => {
    await openForm(REJECTED);
    expect(trade("Plumber")).toBeChecked();
    expect(screen.getByLabelText("PUB licence number").props.value).toBe("ABC-123");
    expect(screen.getByRole("header", { name: "Apply to be a handyman" })).toBeOnTheScreen();
  });

  it("offers no way to apply again when the server says they can't", async () => {
    await signedIn();
    handyman.application.mockResolvedValue({ ...REJECTED, canReapply: false });
    await open();
    expect(await screen.findByText("Rejected")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Apply again" })).toBeNull();
  });

  it("applies again for another trade", async () => {
    await openForm(REJECTED);
    handyman.apply.mockResolvedValue(LOCKSMITH);
    await fireEvent.press(trade("Locksmith"));
    await submit();
    expect(await screen.findByText("Pending review")).toBeOnTheScreen();
    expect(screen.queryByText("Rejected")).toBeNull();
  });
});
