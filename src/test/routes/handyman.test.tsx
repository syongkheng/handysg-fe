// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// The user is signed in the real way: a saved refresh token is exchanged on launch (authApi.refresh is
// mocked), so the screen's getAccessToken() returns "access-1" and we can check it is sent.
import { act, fireEvent, screen } from "@testing-library/react-native";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import { StyleSheet } from "react-native";
import { ApiError } from "@/api/ApiError";
import RootLayout, { unstable_settings } from "@/app/_layout";
import { authApi, type ApiUser } from "@/api/auth";
import { handymanApi, type HandymanApplication } from "@/api/handyman";
import { tokenStore } from "@/auth/tokenStore";
import { clearHandymanCache } from "@/features/handyman/useHandymanApplications";
import { tokens } from "@/test/authApiMock";
import { color, size } from "@/theme/tokens.generated";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
// The system pickers are native; a picked file becomes an expo-file-system File.
jest.mock("expo-image-picker", () => ({ launchImageLibraryAsync: jest.fn(), UIImagePickerPreferredAssetRepresentationMode: { Compatible: "compatible" } }));
jest.mock("expo-document-picker", () => ({ getDocumentAsync: jest.fn() }));
jest.mock("expo-file-system", () => ({
  File: class {
    size = 2048;
    uri: string;
    constructor(mockUri: string) {
      this.uri = mockUri;
    }
  },
}));
const photos = ImagePicker.launchImageLibraryAsync as jest.Mock;
const documents = DocumentPicker.getDocumentAsync as jest.Mock;
const pickedPhoto = (over: object = {}) => ({ canceled: false, assets: [{ uri: "file:///cache/a1.jpg", fileName: "IMG_0001.jpg", mimeType: "image/jpeg", fileSize: 2_500_000, ...over }] });
const pickedFile = (over: object = {}) => ({ canceled: false, assets: [{ uri: "file:///cache/licence.pdf", name: "licence.pdf", mimeType: "application/pdf", size: 340_000, ...over }] });
const auth = authApi as jest.Mocked<typeof authApi>;
const handyman = handymanApi as jest.Mocked<typeof handymanApi>;

const PENDING: HandymanApplication = {
  id: "Ap12abCD",
  trade: "PLUMBER",
  licenceType: "PUB",
  licenceNo: "ABC-123",
  realName: "Tan Ah Kow",
  status: "PENDING",
  createdAt: "2026-12-03T09:02:03.004+08:00",
  hasDocument: true,
  rejectReason: null,
  expiresOn: null,
  reviewedAt: null,
  canReapply: false,
  suspended: false,
  suspendReason: null,
};
const application = (over: Partial<HandymanApplication> = {}): HandymanApplication => ({ ...PENDING, ...over });
const REJECTED = application({ status: "REJECTED", rejectReason: "The photo is too blurry to read.", reviewedAt: "2026-12-04T10:00:00.000+08:00", canReapply: true });

const LOCKSMITH = application({ id: "Lk12abCD", trade: "LOCKSMITH", licenceType: "NONE", licenceNo: null, hasDocument: false });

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
  // Profile's stats card asks for this; these tests don't look at it.
  (handyman.summary as jest.Mock).mockReturnValue(new Promise(() => {}));
  photos.mockReset();
  documents.mockReset();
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
    expect(handyman.applications).not.toHaveBeenCalled();
  });

  it.each(["TECHNICIAN", "ADMIN"] as const)("tells a %s account that only customers can apply, without calling the API", async (type) => {
    await signedIn(type);
    await open();
    expect(await screen.findByText("Only customer accounts can apply to be a handyman.")).toBeOnTheScreen();
    expect(handyman.applications).not.toHaveBeenCalled();
  });

  it("says how long a pending review aims to take, when the server says", async () => {
    await signedIn();
    handyman.applications.mockResolvedValue([application({ expectedReviewDays: 2 })]);
    await open();
    expect(await screen.findByText("HandySG aims to review applications within 2 working days.")).toBeOnTheScreen();
  });

  it("doesn't say it for a reviewed application", async () => {
    await signedIn();
    handyman.applications.mockResolvedValue([{ ...REJECTED, expectedReviewDays: 2 }]);
    await open();
    expect(await screen.findByText("Rejected")).toBeOnTheScreen();
    expect(screen.queryByText(/aims to review/)).toBeNull();
  });

  it("shows a pending application with its details, and goes back to Profile", async () => {
    await signedIn();
    handyman.applications.mockResolvedValue([PENDING]);
    await open();
    expect(await screen.findByText("Pending review")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Handyman applications" })).toBeOnTheScreen();
    expect(screen.getByText("HandySG will review your application.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Trade: Plumber")).toBeOnTheScreen();
    expect(screen.getByLabelText("PUB licence number: ABC-123")).toBeOnTheScreen();
    expect(screen.getByLabelText("Date applied: 3 Dec 2026, 9:02am")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /^Apply again/ })).toBeNull();
    expect(screen.queryByText(/aims to review/)).toBeNull();
    expect(handyman.applications).toHaveBeenCalledWith("access-1", expect.anything());
    await fireEvent.press(screen.getByRole("button", { name: "Back to Profile" }));
    expect(screen).toHavePathname("/profile");
  });

  it.each([
    ["APPROVED", "Approved"],
    ["EXPIRED", "Expired"],
  ] as const)("shows %s in words, without the pending line", async (status, label) => {
    await signedIn();
    handyman.applications.mockResolvedValue([application({ status })]);
    await open();
    expect(await screen.findByText(label)).toBeOnTheScreen();
    expect(screen.queryByText("HandySG will review your application.")).toBeNull();
    expect(screen.queryByText("Reason")).toBeNull();
  });

  it("shows why an application was rejected", async () => {
    await signedIn();
    handyman.applications.mockResolvedValue([REJECTED]);
    await open();
    expect(await screen.findByText("Rejected")).toBeOnTheScreen();
    expect(screen.getByLabelText("Reason: The photo is too blurry to read.")).toBeOnTheScreen();
  });

  it("leaves the reason out when a rejection has none", async () => {
    await signedIn();
    handyman.applications.mockResolvedValue([{ ...REJECTED, rejectReason: null }]);
    await open();
    expect(await screen.findByText("Rejected")).toBeOnTheScreen();
    expect(screen.queryByText("Reason")).toBeNull();
  });

  it("shows the full name sent, and no line for an application without one", async () => {
    await signedIn();
    handyman.applications.mockResolvedValue([PENDING]);
    await open();
    expect(await screen.findByLabelText("Full name: Tan Ah Kow")).toBeOnTheScreen();
    await screen.unmount();
    await tokenStore.clear();
    await signedIn();
    handyman.applications.mockResolvedValue([{ ...PENDING, realName: null }]);
    await open();
    expect(await screen.findByLabelText("Trade: Plumber")).toBeOnTheScreen();
    expect(screen.queryByText("Full name")).toBeNull();
  });

  it("shows no licence line for a locksmith", async () => {
    await signedIn();
    handyman.applications.mockResolvedValue([LOCKSMITH]);
    await open();
    expect(await screen.findByLabelText("Trade: Locksmith")).toBeOnTheScreen();
    expect(screen.queryByText(/licence number/)).toBeNull();
  });

  it("shows a load failure with Try again, then the application", async () => {
    await signedIn();
    handyman.applications.mockRejectedValueOnce(new ApiError(0, "network_error", "Can't reach HandySG. Check your connection and try again."));
    await open();
    expect(await screen.findByText("Couldn’t load your applications")).toBeOnTheScreen();
    expect(screen.getByText("Can't reach HandySG. Check your connection and try again.")).toBeOnTheScreen();
    handyman.applications.mockResolvedValue([PENDING]);
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Pending review")).toBeOnTheScreen();
    expect(screen.queryByText("Couldn’t load your applications")).toBeNull();
  });
});

const trade = (name: "Plumber" | "Electrician" | "Locksmith") => screen.getByRole("radio", { name: new RegExp(`^${name}\\.`) });
const submit = () => fireEvent.press(screen.getByRole("button", { name: "Submit application" }));
const nameField = () => screen.getByLabelText(/^Full name( \(as on your licence\))?$/);
/** Picks a trade and, unless one is filled in already, gives a name. */
async function pick(name: "Plumber" | "Electrician" | "Locksmith") {
  await fireEvent.press(trade(name));
  if (!nameField().props.value) await fireEvent.changeText(nameField(), "Tan Ah Kow");
}

/** The form: the page itself with nothing applied for, otherwise opened with the given application's "Apply again". */
async function openForm(current?: HandymanApplication) {
  await signedIn();
  handyman.applications.mockResolvedValue(current ? [current] : []);
  await open();
  if (current) await fireEvent.press(await screen.findByRole("button", { name: /^Apply again/ }));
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
    await pick("Locksmith");
    expect(screen.queryByText("Choose a trade.")).toBeNull();
    expect(handyman.apply).not.toHaveBeenCalled();
  });

  it("asks plumbers for a PUB number and electricians for an EMA one, and locksmiths for none", async () => {
    await openForm();
    await pick("Plumber");
    expect(screen.getByLabelText("PUB licence number")).toBeOnTheScreen();
    await submit();
    expect(screen.getByText("Enter your PUB licence number.")).toBeOnTheScreen();
    await pick("Electrician");
    expect(screen.queryByText("Enter your PUB licence number.")).toBeNull();
    expect(screen.getByLabelText("EMA licence number")).toBeOnTheScreen();
    await pick("Locksmith");
    expect(screen.queryByLabelText(/licence number/)).toBeNull();
    expect(handyman.apply).not.toHaveBeenCalled();
  });

  it("reports a blank or too long number without cutting it", async () => {
    await openForm();
    await pick("Electrician");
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

  it("asks for the full name in every trade, labelled for the licence where there is one", async () => {
    await openForm();
    expect(screen.queryByLabelText(/^Full name/)).toBeNull();
    await fireEvent.press(trade("Plumber"));
    expect(screen.getByLabelText("Full name (as on your licence)")).toBeOnTheScreen();
    await fireEvent.press(trade("Locksmith"));
    expect(screen.getByLabelText("Full name")).toBeOnTheScreen();
    await submit();
    expect(screen.getByText("Enter your full name.")).toBeOnTheScreen();
    expect(handyman.apply).not.toHaveBeenCalled();
  });

  it.each([
    ["A", "Use 2 to 100 characters."],
    ["a".repeat(101), "Use 2 to 100 characters."],
    ["Tan \u202eKow", "That name has characters that can’t be used. Type it again."],
  ])("refuses the name %j without cutting it", async (value, message) => {
    await openForm();
    await fireEvent.press(trade("Locksmith"));
    await fireEvent.changeText(nameField(), value);
    await submit();
    expect(screen.getByText(message)).toBeOnTheScreen();
    expect(nameField().props.value).toBe(value);
    expect(handyman.apply).not.toHaveBeenCalled();
  });

  it("keeps the name across trades, trims it, and takes any script", async () => {
    await openForm();
    handyman.apply.mockResolvedValue(LOCKSMITH);
    await fireEvent.press(trade("Plumber"));
    await fireEvent.changeText(nameField(), "  Siva s/o Raman 陈 ");
    await fireEvent.press(trade("Locksmith"));
    await submit();
    expect(handyman.apply).toHaveBeenCalledWith({ trade: "LOCKSMITH", realName: "Siva s/o Raman 陈" }, "access-1");
  });

  it("shows the server's complaint about the name on its field", async () => {
    await openForm();
    handyman.apply.mockRejectedValue(new ApiError(400, "invalid_request_realName", "Invalid length - realName", "realName", "length"));
    await pick("Locksmith");
    await submit();
    expect(await screen.findByText("Use 2 to 100 characters.")).toBeOnTheScreen();
    expect(screen.queryByText(/Invalid/)).toBeNull();
  });

  it("fills in the name from an earlier application when applying again", async () => {
    await openForm(REJECTED);
    expect(nameField().props.value).toBe("Tan Ah Kow");
  });

  it("sends a locksmith's trade and name only, then shows the pending application", async () => {
    await openForm();
    handyman.apply.mockResolvedValue(LOCKSMITH);
    await pick("Plumber");
    await fireEvent.changeText(screen.getByLabelText("PUB licence number"), "typed-earlier");
    await pick("Locksmith");
    await submit();
    expect(handyman.apply).toHaveBeenCalledTimes(1);
    expect(handyman.apply).toHaveBeenCalledWith({ trade: "LOCKSMITH", realName: "Tan Ah Kow" }, "access-1");
    expect(await screen.findByText("Pending review")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Submit application" })).toBeNull();
    expect(screen.queryByText(/licence number/)).toBeNull();
  });

  it("can't be sent twice while the request is running", async () => {
    await openForm();
    let answer: (a: HandymanApplication) => void = () => {};
    handyman.apply.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await pick("Locksmith");
    await submit();
    expect(screen.getByRole("button", { name: "Submit application" })).toBeBusy();
    await submit();
    expect(handyman.apply).toHaveBeenCalledTimes(1);
    await act(async () => answer(LOCKSMITH));
    expect(await screen.findByText("Pending review")).toBeOnTheScreen();
  });

  it.each([
    ["a network error", new ApiError(0, "network_error", "Can't reach HandySG. Check your connection and try again."), "Can't reach HandySG. Check your connection and try again."],
    ["too many requests", new ApiError(429, "too_many_requests", "Too many requests."), "Too many attempts. Please try again later."],
    ["no file storage", new ApiError(503, "storage_unavailable", "File uploads and downloads aren't available right now"), "File uploads and downloads aren't available right now"],
    ["a refused account type", new ApiError(403, "forbidden_access", "Forbidden"), "Only customer accounts can apply to be a handyman."],
    ["an unnamed bad request", new ApiError(400, "invalid_request", "Invalid request"), "HandySG couldn’t accept your application. Check your details and try again."],
  ])("shows %s in a notice, keeps the choice and lets them send again", async (_what, error, message) => {
    await openForm();
    handyman.apply.mockRejectedValueOnce(error).mockResolvedValue(LOCKSMITH);
    await pick("Locksmith");
    await submit();
    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(trade("Locksmith")).toBeChecked();
    await submit();
    expect(await screen.findByText("Pending review")).toBeOnTheScreen();
  });

  it("puts a refused trade under the trades, in plain words", async () => {
    await openForm();
    handyman.apply.mockRejectedValue(new ApiError(400, "invalid_request_trade", "Invalid format - trade", "trade", "format"));
    await pick("Locksmith");
    await submit();
    expect(await screen.findByText("Choose a trade.")).toBeOnTheScreen();
    expect(screen.queryByText(/Invalid format/)).toBeNull();
  });

  it("says the trade is already applied for when a 409 turns out to mean that, after showing nothing while reloading", async () => {
    await openForm();
    handyman.apply.mockRejectedValue(new ApiError(409, "conflict", "You have already applied for this trade"));
    let answer: (a: HandymanApplication) => void = () => {};
    handyman.applications.mockReturnValue(new Promise((resolve) => (answer = (a) => resolve([a]))));
    await pick("Locksmith");
    await submit();
    expect(await screen.findByText("Loading your applications…")).toBeOnTheScreen();
    expect(screen.queryByText("You’ve already applied for this trade")).toBeNull();
    expect(screen.queryByText("Couldn’t send your application")).toBeNull();
    await act(async () => answer(LOCKSMITH));
    expect(await screen.findByText("You’ve already applied for this trade")).toBeOnTheScreen();
    expect(screen.getByText("Pending review")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Submit application" })).toBeNull();
  });

  it("shows the server's reason for a 409 when that trade isn't held", async () => {
    await openForm(REJECTED);
    handyman.apply.mockRejectedValue(new ApiError(409, "conflict", "Your handyman profile is suspended"));
    handyman.applications.mockResolvedValue([{ ...REJECTED, canReapply: false }]);
    await pick("Locksmith");
    await submit();
    expect(await screen.findByText("Your handyman profile is suspended")).toBeOnTheScreen();
    expect(screen.getByText("Couldn’t send your application")).toBeOnTheScreen();
    expect(screen.queryByText("You’ve already applied for this trade")).toBeNull();
  });

  it("shows the load error, not the form, if the application can't be loaded after a 409", async () => {
    await openForm();
    handyman.apply.mockRejectedValue(new ApiError(409, "conflict", "You have already applied for this trade"));
    handyman.applications.mockRejectedValue(new ApiError(0, "network_error", "offline"));
    await pick("Locksmith");
    await submit();
    expect(await screen.findByText("Couldn’t load your applications")).toBeOnTheScreen();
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
    handyman.applications.mockResolvedValue([{ ...REJECTED, canReapply: false }]);
    await open();
    expect(await screen.findByText("Rejected")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /^Apply again/ })).toBeNull();
  });

  it("can't change trade while sending", async () => {
    await openForm();
    handyman.apply.mockReturnValue(new Promise(() => {}));
    await pick("Locksmith");
    await submit();
    for (const name of ["Plumber", "Electrician", "Locksmith"] as const) expect(trade(name)).toBeDisabled();
    await pick("Plumber");
    expect(trade("Locksmith")).toBeChecked();
  });

  it("keeps a number and file per trade, filling in only the redone trade's number and never a file", async () => {
    await openForm(REJECTED);
    documents.mockResolvedValue(pickedFile());
    await choose("Choose file");
    expect(await screen.findByText("licence.pdf")).toBeOnTheScreen();

    await pick("Electrician");
    expect(screen.getByLabelText("EMA licence number").props.value).toBe("");
    expect(screen.queryByText("licence.pdf")).toBeNull();
    await fireEvent.changeText(screen.getByLabelText("EMA licence number"), "E-1");
    await submit();
    expect(screen.getByText("Add a photo or file of your licence.")).toBeOnTheScreen();
    expect(handyman.apply).not.toHaveBeenCalled();

    await pick("Plumber");
    expect(screen.getByLabelText("PUB licence number").props.value).toBe("ABC-123");
    expect(screen.getByText("licence.pdf")).toBeOnTheScreen();
    await pick("Electrician");
    expect(screen.getByLabelText("EMA licence number").props.value).toBe("E-1");
  });

  it("offers no way back to a list when nothing has been applied for", async () => {
    await openForm();
    expect(screen.queryByRole("button", { name: "Back to my applications" })).toBeNull();
  });
});

const ELECTRICIAN = application({ id: "El12abCD", trade: "ELECTRICIAN", licenceType: "EMA", licenceNo: "E-9", status: "APPROVED" });
const another = () => fireEvent.press(screen.getByRole("button", { name: "Apply for another trade" }));

async function openList(...applications: HandymanApplication[]) {
  await signedIn();
  handyman.applications.mockResolvedValue(applications);
  await open();
  await screen.findByRole("header", { name: "Handyman applications" });
  await screen.findAllByLabelText(/^Trade: /);
}

describe("/handyman with applications", () => {
  it("shows one card per trade in the usual order, each with its own Apply again when allowed", async () => {
    await openList(LOCKSMITH, ELECTRICIAN, REJECTED);
    expect(screen.getAllByLabelText(/^Trade: /).map((n) => n.props.accessibilityLabel)).toEqual(["Trade: Plumber", "Trade: Electrician", "Trade: Locksmith"]);
    expect(screen.getAllByRole("button", { name: /^Apply again/ })).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Apply again as a plumber" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Submit application" })).toBeNull();
  });

  it("offers no other trade once all three are held", async () => {
    await openList(PENDING, ELECTRICIAN, LOCKSMITH);
    expect(screen.queryByRole("button", { name: "Apply for another trade" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Apply again/ })).toBeNull();
  });

  it("applies for another trade, with the held ones shown but not selectable, then returns to the list with both", async () => {
    await openList(PENDING, ELECTRICIAN);
    await another();
    expect(screen.getByRole("header", { name: "Apply to be a handyman" })).toBeOnTheScreen();
    expect(screen.getAllByRole("radio").map((n) => n.props.accessibilityLabel)).toEqual([
      "Plumber. Application already in progress",
      "Electrician. Already approved",
      "Locksmith. No licence needed",
    ]);
    for (const name of ["Plumber", "Electrician"] as const) {
      expect(trade(name)).toBeDisabled();
      await fireEvent.press(trade(name));
      expect(trade(name)).not.toBeChecked();
    }
    expect(trade("Locksmith")).toBeEnabled();
    expect(screen.queryByLabelText(/licence number/)).toBeNull();
    handyman.apply.mockResolvedValue(LOCKSMITH);
    await pick("Locksmith");
    await submit();
    expect(await screen.findByLabelText("Trade: Locksmith")).toBeOnTheScreen();
    expect(screen.getAllByLabelText(/^Trade: /)).toHaveLength(3);
    expect(screen.queryByRole("button", { name: "Submit application" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Apply for another trade" })).toBeNull();
  });

  it("leaves rejected and expired trades selectable, and greys out one that may not be redone", async () => {
    await openList(REJECTED, application({ ...ELECTRICIAN, status: "EXPIRED", canReapply: true }), { ...LOCKSMITH, status: "REJECTED" });
    await another();
    expect(trade("Plumber")).toBeEnabled();
    expect(trade("Electrician")).toBeEnabled();
    expect(trade("Locksmith")).toBeDisabled();
    expect(screen.getByRole("radio", { name: "Locksmith. You can’t apply for this trade at the moment" })).toBeOnTheScreen();
  });

  it("lets go of the picked trade when a refresh shows it held, keeping the form and all three trades", async () => {
    await openList(ELECTRICIAN);
    await another();
    await pick("Plumber");
    await fireEvent.changeText(screen.getByLabelText("PUB licence number"), "TYPED-1");
    handyman.applications.mockResolvedValue([PENDING, ELECTRICIAN]);
    await act(async () => router.push("/privacy"));
    await act(async () => router.back());
    expect(screen.getByRole("button", { name: "Submit application" })).toBeEnabled();
    expect(screen.getAllByRole("radio")).toHaveLength(3);
    expect(trade("Plumber")).not.toBeChecked();
    expect(trade("Plumber")).toBeDisabled();
    expect(screen.queryByLabelText(/licence number/)).toBeNull();
    await submit();
    expect(screen.getByText("Choose a trade.")).toBeOnTheScreen();
    expect(handyman.apply).not.toHaveBeenCalled();
  });

  it("can't submit when a refresh leaves no trade open", async () => {
    await openList(PENDING, ELECTRICIAN);
    await another();
    handyman.applications.mockResolvedValue([PENDING, ELECTRICIAN, LOCKSMITH]);
    await act(async () => router.push("/privacy"));
    await act(async () => router.back());
    expect(screen.getAllByRole("radio")).toHaveLength(3);
    expect(screen.getByRole("button", { name: "Submit application" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Back to my applications" })).toBeEnabled();
  });

  it("opens with nothing picked and the refused trade greyed after a 409", async () => {
    await openList(ELECTRICIAN);
    await another();
    handyman.apply.mockRejectedValue(new ApiError(409, "conflict", "You have already applied for this trade"));
    handyman.applications.mockResolvedValue([ELECTRICIAN, LOCKSMITH]);
    await pick("Locksmith");
    await submit();
    expect(await screen.findByText("You’ve already applied for this trade")).toBeOnTheScreen();
    await another();
    expect(trade("Locksmith")).toBeDisabled();
    for (const name of ["Plumber", "Electrician", "Locksmith"] as const) expect(trade(name)).not.toBeChecked();
  });

  it("keeps a rejection on show after applying for a different trade, with a rejected trade still offered", async () => {
    await openList(REJECTED);
    await another();
    expect(screen.getAllByRole("radio")).toHaveLength(3);
    expect(trade("Plumber")).not.toBeChecked();
    handyman.apply.mockResolvedValue(LOCKSMITH);
    await pick("Locksmith");
    await submit();
    expect(await screen.findByText("Pending review")).toBeOnTheScreen();
    expect(screen.getByText("Rejected")).toBeOnTheScreen();
  });

  it("goes back to the list without sending, but not while sending", async () => {
    await openList(PENDING);
    await another();
    await fireEvent.press(screen.getByRole("button", { name: "Back to my applications" }));
    expect(screen.getByLabelText("Trade: Plumber")).toBeOnTheScreen();
    expect(handyman.apply).not.toHaveBeenCalled();
    await another();
    handyman.apply.mockReturnValue(new Promise(() => {}));
    await pick("Locksmith");
    await submit();
    expect(screen.getByRole("button", { name: "Back to my applications" })).toBeDisabled();
  });

  it.each([
    ["from an empty list", [] as HandymanApplication[]],
    ["from the list", [ELECTRICIAN]],
  ])("a refresh on focus keeps the form opened %s, and what was entered", async (_what, before) => {
    await signedIn();
    handyman.applications.mockResolvedValue(before);
    await open();
    if (before.length) await fireEvent.press(await screen.findByRole("button", { name: "Apply for another trade" }));
    await fireEvent.press(await screen.findByRole("radio", { name: /^Plumber\./ }));
    await fireEvent.changeText(screen.getByLabelText("PUB licence number"), "TYPED-1");
    // Another trade has since been applied for elsewhere.
    handyman.applications.mockResolvedValue([LOCKSMITH, ...before]);
    const calls = handyman.applications.mock.calls.length;
    await act(async () => router.push("/privacy"));
    await act(async () => router.back());
    expect(handyman.applications.mock.calls.length).toBeGreaterThan(calls);
    expect(trade("Plumber")).toBeChecked();
    expect(trade("Locksmith")).toBeDisabled();
    expect(screen.getByLabelText("PUB licence number").props.value).toBe("TYPED-1");
    expect(screen.getByRole("button", { name: "Back to my applications" })).toBeOnTheScreen();
  });

  it("a 409 arriving after the page has gone reloads nothing", async () => {
    await openForm();
    let refuse: (e: Error) => void = () => {};
    handyman.apply.mockReturnValue(new Promise((_resolve, reject) => (refuse = reject)));
    await pick("Locksmith");
    await submit();
    await fireEvent.press(screen.getByRole("button", { name: "Back to Profile" }));
    expect(await screen.findByRole("link", { name: "Apply to be a handyman" })).toBeOnTheScreen();
    const calls = handyman.applications.mock.calls.length;
    await act(async () => refuse(new ApiError(409, "conflict", "You have already applied for this trade")));
    expect(handyman.applications).toHaveBeenCalledTimes(calls);
  });

  it("says the trade is already applied for when a timed-out upload is sent again", async () => {
    await openForm();
    documents.mockResolvedValue(pickedFile());
    await pick("Plumber");
    await fireEvent.changeText(screen.getByLabelText("PUB licence number"), "ABC-123");
    await fireEvent.press(screen.getByRole("button", { name: "Choose file" }));
    await screen.findByText("licence.pdf");
    handyman.apply
      .mockRejectedValueOnce(new ApiError(0, "timeout", "HandySG is taking too long to respond. Try again."))
      .mockRejectedValueOnce(new ApiError(409, "conflict", "You have already applied for this trade"));
    await submit();
    expect(await screen.findByText("HandySG is taking too long to respond. Try again.")).toBeOnTheScreen();
    handyman.applications.mockResolvedValue([PENDING]);
    await submit();
    expect(await screen.findByText("You’ve already applied for this trade")).toBeOnTheScreen();
    expect(screen.getByText("Pending review")).toBeOnTheScreen();
  });
});

const choose = (name: "Choose photo" | "Choose file") => fireEvent.press(screen.getByRole("button", { name }));
const number = () => screen.getByLabelText("PUB licence number");

async function plumberForm() {
  await openForm();
  await pick("Plumber");
  await fireEvent.changeText(number(), "  ABC-123  ");
}

describe("/handyman licence file", () => {
  it("is asked of plumbers and electricians only", async () => {
    await openForm();
    expect(screen.queryByText("Licence document")).toBeNull();
    await pick("Electrician");
    expect(screen.getByText("Licence document")).toBeOnTheScreen();
    expect(screen.getByText("One JPG, PNG or PDF, up to 10 MB.")).toBeOnTheScreen();
    await pick("Locksmith");
    expect(screen.queryByText("Licence document")).toBeNull();
  });

  it("is required: both missing things are pointed out and nothing is sent", async () => {
    await openForm();
    await pick("Plumber");
    await submit();
    expect(screen.getByText("Enter your PUB licence number.")).toBeOnTheScreen();
    expect(screen.getByText("Add a photo or file of your licence.")).toBeOnTheScreen();
    expect(handyman.apply).not.toHaveBeenCalled();
  });

  it("takes a photo from the library as a compatible, re-encoded image, then sends it as a file with the trimmed number", async () => {
    await plumberForm();
    photos.mockResolvedValue(pickedPhoto());
    handyman.apply.mockResolvedValue(PENDING);
    await choose("Choose photo");
    expect(photos).toHaveBeenCalledWith({ mediaTypes: ["images"], preferredAssetRepresentationMode: "compatible", quality: 0.9 });
    expect(await screen.findByText("IMG_0001.jpg")).toBeOnTheScreen();
    expect(screen.getByText("2.4 MB")).toBeOnTheScreen();
    await submit();
    expect(handyman.apply).toHaveBeenCalledWith({ trade: "PLUMBER", realName: "Tan Ah Kow", licenceNo: "ABC-123", licenceFile: expect.objectContaining({ uri: "file:///cache/a1.jpg" }) }, "access-1");
    expect(await screen.findByText("Pending review")).toBeOnTheScreen();
  });

  it("takes a PDF from Files, and can remove it again", async () => {
    await plumberForm();
    documents.mockResolvedValue(pickedFile());
    await choose("Choose file");
    expect(documents).toHaveBeenCalledWith({ type: ["image/jpeg", "image/png", "application/pdf"], copyToCacheDirectory: true, base64: false });
    expect(await screen.findByText("licence.pdf")).toBeOnTheScreen();
    expect(screen.getByText("332 KB")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Remove licence file" }));
    expect(screen.queryByText("licence.pdf")).toBeNull();
    expect(screen.getByRole("button", { name: "Choose file" })).toBeOnTheScreen();
  });

  it("changes nothing when the picker is closed", async () => {
    await plumberForm();
    documents.mockResolvedValue({ canceled: true, assets: null });
    await choose("Choose file");
    expect(screen.getByText("One JPG, PNG or PDF, up to 10 MB.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Choose file" })).toBeEnabled();
  });

  it.each([
    ["a photo that stayed HEIC", "Choose photo", () => photos.mockResolvedValue(pickedPhoto({ uri: "file:///cache/a1.heic", mimeType: "image/heic" })), "That photo couldn’t be turned into a JPG or PNG. Choose another photo, or a file."],
    ["another kind of file", "Choose file", () => documents.mockResolvedValue(pickedFile({ name: "cv.docx", uri: "file:///cache/cv.docx", mimeType: "application/msword" })), "Choose a JPG, PNG or PDF file."],
    ["a file over 10 MB", "Choose file", () => documents.mockResolvedValue(pickedFile({ size: 10 * 1024 * 1024 + 1 })), "Choose a file of 10 MB or smaller."],
    ["an empty file", "Choose file", () => documents.mockResolvedValue(pickedFile({ size: 0 })), "That file is empty. Choose another one."],
    ["a picker that fails", "Choose photo", () => photos.mockRejectedValue(new Error("boom")), "Couldn’t open that. Try again, or choose another one."],
  ] as const)("refuses %s with a clear message", async (_what, button, arrange, message) => {
    await plumberForm();
    arrange();
    await choose(button);
    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Remove licence file" })).toBeNull();
  });

  it("accepts a file of exactly 10 MB, and goes by the extension when no type is given", async () => {
    await plumberForm();
    documents.mockResolvedValue(pickedFile({ size: 10 * 1024 * 1024, mimeType: undefined }));
    await choose("Choose file");
    expect(await screen.findByText("10.0 MB")).toBeOnTheScreen();
  });

  it.each([
    ["mandatory", "Add a photo or file of your licence."],
    ["format", "Choose a JPG, PNG or PDF file."],
    ["length", "Choose a file of 10 MB or smaller."],
  ])("shows the server's %s complaint about the file in plain words, keeping the number and the file", async (kind, message) => {
    await plumberForm();
    documents.mockResolvedValue(pickedFile());
    await choose("Choose file");
    handyman.apply.mockRejectedValue(new ApiError(400, "invalid_request_licenceFile", `Invalid ${kind} - licenceFile`, "licenceFile", kind));
    await submit();
    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(screen.getByText("licence.pdf")).toBeOnTheScreen();
    expect(number().props.value).toBe("  ABC-123  ");
  });

  it.each([
    ["mandatory", "Enter your PUB licence number."],
    ["length", "Use 64 characters or fewer."],
    ["format", "Check your licence number."],
  ])("shows the server's %s complaint about the number on its field", async (kind, message) => {
    await plumberForm();
    documents.mockResolvedValue(pickedFile());
    await choose("Choose file");
    handyman.apply.mockRejectedValue(new ApiError(400, "invalid_request_licenceNo", `Invalid ${kind} - licenceNo`, "licenceNo", kind));
    await submit();
    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(screen.queryByText(/Invalid/)).toBeNull();
  });

  it("keeps the number and the file when sending fails, so it can be sent again", async () => {
    await plumberForm();
    documents.mockResolvedValue(pickedFile());
    await choose("Choose file");
    handyman.apply.mockRejectedValueOnce(new ApiError(0, "timeout", "HandySG is taking too long to respond. Try again.")).mockResolvedValue(PENDING);
    await submit();
    expect(await screen.findByText("HandySG is taking too long to respond. Try again.")).toBeOnTheScreen();
    expect(screen.getByText("licence.pdf")).toBeOnTheScreen();
    await submit();
    expect(await screen.findByText("Pending review")).toBeOnTheScreen();
    expect(handyman.apply).toHaveBeenCalledTimes(2);
  });

  it("needs a new file when applying again", async () => {
    await openForm(REJECTED);
    await submit();
    expect(screen.getByText("Add a photo or file of your licence.")).toBeOnTheScreen();
    expect(handyman.apply).not.toHaveBeenCalled();
  });
});

const openProfile = () => renderRouter(appRoutes, { initialUrl: "/profile" });

describe("Profile's handyman row", () => {
  it("invites a guest, sends them to log in, and makes no request", async () => {
    await openProfile();
    await fireEvent.press(await screen.findByRole("link", { name: "Apply to be a handyman" }));
    expect(screen).toHavePathname("/login");
    expect(await screen.findByRole("header", { name: "Log in to apply to be a handyman" })).toBeOnTheScreen();
    expect(handyman.applications).not.toHaveBeenCalled();
  });

  it.each(["TECHNICIAN", "ADMIN"] as const)("isn't shown to a %s account", async (type) => {
    await signedIn(type);
    await openProfile();
    expect(await screen.findByText("tan_ah_kow")).toBeOnTheScreen();
    expect(screen.queryByRole("link", { name: /handyman/i })).toBeNull();
    expect(handyman.applications).not.toHaveBeenCalled();
  });

  it("invites a customer who hasn't applied, and shows the new status after they do", async () => {
    await signedIn();
    handyman.applications.mockResolvedValue([]);
    handyman.apply.mockResolvedValue(LOCKSMITH);
    await openProfile();
    await fireEvent.press(await screen.findByRole("link", { name: "Apply to be a handyman" }));
    expect(screen).toHavePathname("/handyman");
    await fireEvent.press(await screen.findByRole("radio", { name: /^Locksmith\./ }));
    await fireEvent.changeText(nameField(), "Tan Ah Kow");
    // From here the server would answer with the application, but Profile mustn't have to wait for it.
    handyman.applications.mockReturnValue(new Promise(() => {}));
    await submit();
    expect(await screen.findByText("Pending review")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Back to Profile" }));
    expect(screen).toHavePathname("/profile");
    expect(await screen.findByRole("link", { name: "Locksmith application, Pending review" })).toBeOnTheScreen();
    expect(screen.queryByRole("link", { name: "Apply to be a handyman" })).toBeNull();
  });

  it.each([
    ["PENDING", "Pending review"],
    ["REJECTED", "Rejected"],
    ["EXPIRED", "Expired"],
  ] as const)("shows %s in words and opens the applications", async (status, label) => {
    await signedIn();
    handyman.applications.mockResolvedValue([application({ status })]);
    await openProfile();
    await fireEvent.press(await screen.findByRole("link", { name: `Plumber application, ${label}` }));
    expect(screen).toHavePathname("/handyman");
    expect(screen.queryByRole("link", { name: "Apply to be a handyman" })).toBeNull();
  });

  it("has a row per trade that isn't approved, in the usual order", async () => {
    await signedIn();
    handyman.applications.mockResolvedValue([LOCKSMITH, application({ ...ELECTRICIAN, status: "PENDING" }), REJECTED]);
    await openProfile();
    await screen.findByRole("link", { name: "Plumber application, Rejected" });
    expect(screen.getAllByRole("link", { name: / application, / }).map((n) => n.props.accessibilityLabel)).toEqual([
      "Plumber application, Rejected",
      "Electrician application, Pending review",
      "Locksmith application, Pending review",
    ]);
    expect(screen.queryByRole("link", { name: "Apply to be a handyman" })).toBeNull();
    await fireEvent.press(screen.getByRole("link", { name: "Electrician application, Pending review" }));
    expect(screen).toHavePathname("/handyman");
  });

  it("is neutral while loading", async () => {
    await signedIn();
    handyman.applications.mockReturnValue(new Promise(() => {}));
    await openProfile();
    expect(await screen.findByRole("link", { name: "Handyman application" })).toBeOnTheScreen();
    expect(screen.queryByRole("link", { name: "Apply to be a handyman" })).toBeNull();
  });

  it("says it couldn't load, without inviting, and leaves the rest of Profile working", async () => {
    await signedIn();
    handyman.applications.mockRejectedValue(new ApiError(0, "network_error", "offline"));
    await openProfile();
    expect(await screen.findByRole("link", { name: "Handyman application, Couldn’t load" })).toBeOnTheScreen();
    expect(screen.queryByRole("link", { name: "Apply to be a handyman" })).toBeNull();
    expect(screen.getByRole("button", { name: "Log out" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: "Export my data" }));
    expect(screen).toHavePathname("/account/export");
  });
});

const approved = (over: Partial<HandymanApplication> = {}) => application({ status: "APPROVED", reviewedAt: "2026-12-05T00:30:00.000+08:00", ...over });
const APPROVED_PLUMBER = approved();
const APPROVED_ELECTRICIAN = approved({ ...ELECTRICIAN, reviewedAt: "2026-12-04T23:30:00.000+08:00" });
const APPROVED_LOCKSMITH = approved({ ...LOCKSMITH, status: "APPROVED", reviewedAt: "2026-12-05T10:00:00.000+08:00" });
const OFFLINE = new ApiError(0, "network_error", "Can't reach HandySG. Check your connection and try again.");
const badge = (name: string) => screen.getByRole("button", { name: `${name}, approved` });
const badges = () => screen.queryAllByRole("button", { name: /, approved$/ });
const refocus = async () => {
  await act(async () => router.push("/privacy"));
  await act(async () => router.back());
};

describe("Profile's approved trade badges", () => {
  async function profileWith(...applications: HandymanApplication[]) {
    await signedIn();
    handyman.applications.mockResolvedValue(applications);
    await openProfile();
    await screen.findByText("tan_ah_kow");
  }

  it("shows a badge per approved trade in the usual order, and keeps the rest as rows", async () => {
    await profileWith(APPROVED_LOCKSMITH, REJECTED, APPROVED_ELECTRICIAN);
    await screen.findByRole("link", { name: "Plumber application, Rejected" });
    expect(badges().map((n) => n.props.accessibilityLabel)).toEqual(["Electrician, approved", "Locksmith, approved"]);
    expect(screen.queryByRole("link", { name: /(Electrician|Locksmith) application/ })).toBeNull();
    expect(screen.queryByRole("link", { name: "Apply for another trade" })).toBeNull();
    expect(screen.queryByText(/Licensed/)).toBeNull();
  });

  it.each(["PENDING", "REJECTED", "EXPIRED"] as const)("gives a %s application no badge", async (status) => {
    await profileWith(application({ status }));
    await screen.findByRole("link", { name: /^Plumber application, / });
    expect(badges()).toHaveLength(0);
  });

  it("offers one row to apply for another trade when everything applied for is approved", async () => {
    await profileWith(APPROVED_PLUMBER, APPROVED_ELECTRICIAN);
    await fireEvent.press(await screen.findByRole("link", { name: "Apply for another trade" }));
    expect(screen).toHavePathname("/handyman");
  });

  it("has no handyman group once all three are approved", async () => {
    await profileWith(APPROVED_PLUMBER, APPROVED_ELECTRICIAN, APPROVED_LOCKSMITH);
    await screen.findByRole("button", { name: "Plumber, approved" });
    expect(badges()).toHaveLength(3);
    expect(screen.queryByRole("header", { name: "Handyman" })).toBeNull();
    expect(screen.queryByRole("link", { name: /handyman|application|another trade/i })).toBeNull();
  });

  it.each([
    ["Plumber", "/handyman/plumber"],
    ["Electrician", "/handyman/electrician"],
    ["Locksmith", "/handyman/locksmith"],
  ])("opens the %s details and comes back to Profile", async (name, path) => {
    await profileWith(APPROVED_PLUMBER, APPROVED_ELECTRICIAN, APPROVED_LOCKSMITH);
    await fireEvent.press(await screen.findByRole("button", { name: `${name}, approved` }));
    expect(screen).toHavePathname(path);
    expect(await screen.findByRole("header", { name })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Back to Profile" }));
    expect(screen).toHavePathname("/profile");
    expect(badge(name)).toBeOnTheScreen();
  });

  it("draws a small green pill naming the trade inside a 44px button, with a focus ring on the pill", async () => {
    await profileWith(APPROVED_PLUMBER);
    const button = await screen.findByRole("button", { name: "Plumber, approved" });
    expect(StyleSheet.flatten(button.props.style)).toMatchObject({ minHeight: size.tapTarget, minWidth: size.tapTarget });
    expect(button.props.hitSlop).toBeUndefined();
    expect(screen.getByText("Plumber")).toBeOnTheScreen();
    expect(screen.queryByText("Approved")).toBeNull();
    const pill = () => StyleSheet.flatten(screen.getByText("Plumber").parent!.props.style);
    expect(pill().backgroundColor).toBe(color.light.badgeApprovedBg);
    expect(pill().outlineWidth).toBeUndefined();
    await fireEvent(button, "focus");
    expect(pill()).toMatchObject({ outlineWidth: 3, outlineColor: color.light.focusRing });
    await fireEvent(button, "blur");
    expect(pill().outlineWidth).toBeUndefined();
  });

  it("keeps the last known badges when a refresh fails", async () => {
    await profileWith(APPROVED_PLUMBER);
    await screen.findByRole("button", { name: "Plumber, approved" });
    handyman.applications.mockRejectedValue(OFFLINE);
    const calls = handyman.applications.mock.calls.length;
    await refocus();
    expect(handyman.applications.mock.calls.length).toBeGreaterThan(calls);
    expect(badge("Plumber")).toBeOnTheScreen();
    expect(screen.queryByRole("link", { name: /Couldn’t load/ })).toBeNull();
  });
});

describe("/handyman/[trade]", () => {
  const openTrade = (trade: string) => renderRouter(appRoutes, { initialUrl: `/handyman/${trade}` });
  async function openWith(trade: string, ...applications: HandymanApplication[]) {
    await signedIn();
    handyman.applications.mockResolvedValue(applications);
    await openTrade(trade);
  }

  it.each([
    ["plumber", APPROVED_PLUMBER, "Date approved: 5 Dec 2026", "PUB licence number: ABC-123"],
    ["electrician", APPROVED_ELECTRICIAN, "Date approved: 4 Dec 2026", "EMA licence number: E-9"],
  ])("shows the %s approval date and licence number", async (trade, a, date, licence) => {
    await openWith(trade, a);
    expect(await screen.findByLabelText(date)).toBeOnTheScreen();
    expect(screen.getByLabelText(licence)).toBeOnTheScreen();
    expect(screen.getByText("Approved")).toBeOnTheScreen();
    expect(screen.queryByText("No licence needed")).toBeNull();
    expect(screen.queryByText(/expir/i)).toBeNull();
    expect(handyman.applications).toHaveBeenCalledWith("access-1", expect.anything());
  });

  it("shows a locksmith's date and that no licence is needed, never calling them licensed", async () => {
    await openWith("locksmith", APPROVED_LOCKSMITH);
    expect(await screen.findByText("No licence needed")).toBeOnTheScreen();
    expect(screen.getByLabelText("Date approved: 5 Dec 2026")).toBeOnTheScreen();
    expect(screen.queryByText(/licence number/)).toBeNull();
    expect(screen.queryByText(/Licensed/)).toBeNull();
  });

  it("leaves the date out when there is none", async () => {
    await openWith("plumber", approved({ reviewedAt: null }));
    expect(await screen.findByLabelText("PUB licence number: ABC-123")).toBeOnTheScreen();
    expect(screen.queryByText("Date approved")).toBeNull();
  });

  it("says until when the licence is valid", async () => {
    await openWith("plumber", approved({ expiresOn: "2099-03-05" }));
    expect(await screen.findByLabelText("Licence valid until: 5 Mar 2099")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Apply again" })).toBeNull();
  });

  it("shows an expired licence as expired, with the way to apply again", async () => {
    await openWith("plumber", approved({ status: "EXPIRED", expiresOn: "2026-12-01", canReapply: true }));
    expect(await screen.findByLabelText("Licence was valid until: 1 Dec 2026")).toBeOnTheScreen();
    expect(screen.getByText("Expired")).toBeOnTheScreen();
    expect(screen.getByText("It has expired, so you can’t take new jobs for this trade. Apply again with your renewed licence.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Apply again" }));
    expect(screen).toHavePathname("/handyman");
  });

  it("shows a long licence number in full", async () => {
    const long = "A".repeat(64);
    await openWith("plumber", approved({ licenceNo: long }));
    expect((await screen.findByText(long)).props.numberOfLines).toBeUndefined();
  });

  it("shows loading until the answer arrives", async () => {
    await signedIn();
    handyman.applications.mockReturnValue(new Promise(() => {}));
    await openTrade("plumber");
    expect(await screen.findByText("Loading your approval…")).toBeOnTheScreen();
    expect(screen.queryByText("Approval not found")).toBeNull();
  });

  it("shows a load failure with Try again, then the approval", async () => {
    await signedIn();
    handyman.applications.mockRejectedValue(OFFLINE);
    await openTrade("plumber");
    expect(await screen.findByText("Couldn’t load your approval")).toBeOnTheScreen();
    expect(screen.getByText("Can't reach HandySG. Check your connection and try again.")).toBeOnTheScreen();
    handyman.applications.mockResolvedValue([APPROVED_PLUMBER]);
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByLabelText("PUB licence number: ABC-123")).toBeOnTheScreen();
    expect(screen.queryByText("Couldn’t load your approval")).toBeNull();
  });

  it.each([
    ["a trade never applied for", "electrician", [APPROVED_PLUMBER]],
    ["a pending trade", "plumber", [PENDING]],
    ["a rejected trade", "plumber", [REJECTED]],
    ["an unknown trade", "painter", [APPROVED_PLUMBER]],
    ["a malformed address", "%3Cscript%3E", [APPROVED_PLUMBER]],
  ])("says not found for %s", async (_what, trade, applications) => {
    await openWith(trade, ...applications);
    expect(await screen.findByText("Approval not found")).toBeOnTheScreen();
    expect(screen.queryByText(/licence number/)).toBeNull();
    expect(screen.queryByText(/script|painter/)).toBeNull();
  });

  it("goes to Profile from its back button when opened from a link", async () => {
    // With the app's anchor, a link puts Home underneath.
    await signedIn();
    handyman.applications.mockResolvedValue([APPROVED_PLUMBER]);
    await renderRouter({ ...appRoutes, _layout: { default: RootLayout, unstable_settings } }, { initialUrl: "/handyman/plumber" });
    expect(await screen.findByLabelText("PUB licence number: ABC-123")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Back to Profile" }));
    expect(screen).toHavePathname("/profile");
  });

  it("asks a guest to log in with its reason, without calling the API", async () => {
    await openTrade("plumber");
    expect(await screen.findByText("Log in to see your handyman approval.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByRole("header", { name: "Log in to see your handyman approval" })).toBeOnTheScreen();
    expect(handyman.applications).not.toHaveBeenCalled();
  });

  it.each(["TECHNICIAN", "ADMIN"] as const)("tells a %s account it is for customers, without calling the API", async (type) => {
    await signedIn(type);
    await openTrade("plumber");
    expect(await screen.findByText("Only customer accounts can be approved as a handyman.")).toBeOnTheScreen();
    expect(handyman.applications).not.toHaveBeenCalled();
  });

  it("shows nothing of the previous account after another one logs in", async () => {
    await openWith("plumber", APPROVED_PLUMBER);
    await screen.findByLabelText("PUB licence number: ABC-123");
    handyman.applications.mockReturnValue(new Promise(() => {}));
    await screen.unmount();
    auth.refresh.mockResolvedValue(tokens({ user: { ...tokens().user, id: "other001" } }));
    await openTrade("plumber");
    expect(await screen.findByText("Loading your approval…")).toBeOnTheScreen();
    expect(screen.queryByText("ABC-123")).toBeNull();
  });
});
