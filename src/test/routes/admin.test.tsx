// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// The user is signed in the real way: a saved refresh token is exchanged on launch (authApi.refresh is
// mocked), which is also what happens on a cold start from a deep link.
import { act, fireEvent, screen } from "@testing-library/react-native";
import { Keyboard, Linking, ScrollView } from "react-native";
import { router } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import { adminApi, type AdminApplication, type AdminApplicationDetail, type LicenceDocument } from "@/api/admin";
import { ApiError, CLIENT_ERROR } from "@/api/ApiError";
import { authApi, type ApiUser } from "@/api/auth";
import { tokenStore } from "@/auth/tokenStore";
import { CONFIRM_ARM_MS } from "@/features/admin/ReviewActions";
import { tokens } from "@/test/authApiMock";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(() => Promise.resolve([])), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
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
  expiresOn: null,
  applicant: { id: "user0001", username: "tan_ah_kow" },
  suspended: false,
};
const row = (over: Partial<AdminApplication> = {}): AdminApplication => ({ ...ROW, ...over });
const PDF: LicenceDocument = { url: "/files/tok1.sig", mime: "application/pdf", size: 340_000, expiresInSeconds: 300 };
const PHOTO: LicenceDocument = { ...PDF, url: "/files/photo1.sig", mime: "image/jpeg" };
const DETAIL: AdminApplicationDetail = {
  ...ROW,
  applicant: { ...ROW.applicant, email: "tan@example.test" },
  profileStatus: "PENDING_REVIEW",
  suspendedAt: null,
  suspendReason: null,
  document: PDF,
  realName: "Tan Ah Kow",
};
const detail = (over: Partial<AdminApplicationDetail> = {}): AdminApplicationDetail => ({ ...DETAIL, ...over });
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
  admin.application.mockResolvedValue(DETAIL);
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
    expect(admin.application).not.toHaveBeenCalled();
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
    expect(screen.getByLabelText("Loading applications")).toBeOnTheScreen();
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
    // The status filter goes with the list; only the section chips are left.
    expect(screen.queryByRole("radio", { name: "Approved" })).toBeNull();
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

const DETAIL_URL = "/admin/Ap12abCD";
const fact = (label: string, value: string) => screen.getByLabelText(`${label}: ${value}`);

describe("/admin/[id]", () => {
  let openURL: jest.SpyInstance;
  beforeEach(() => {
    openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it("opens once from a row, even when tapped twice, and goes back to the list", async () => {
    await signedIn();
    await open();
    const first = await screen.findByLabelText(ROW_NAME);
    // Two taps before the new page has taken over.
    await act(async () => {
      void fireEvent.press(first);
      void fireEvent.press(first);
    });
    expect(screen).toHavePathname(DETAIL_URL);
    expect(await screen.findByLabelText("Email: tan@example.test")).toBeOnTheScreen();
    expect(admin.application).toHaveBeenCalledTimes(1);
    expect(admin.application).toHaveBeenCalledWith("Ap12abCD", "access-1", expect.anything());
    await fireEvent.press(screen.getByRole("button", { name: "Back to Admin" }));
    expect(screen).toHavePathname("/admin");
    await fireEvent.press(await screen.findByLabelText(ROW_NAME));
    expect(screen).toHavePathname(DETAIL_URL);
  });

  it("goes back to the Admin tab when it was opened from a link", async () => {
    await signedIn();
    await open(DETAIL_URL);
    await screen.findByLabelText("Email: tan@example.test");
    await fireEvent.press(screen.getByRole("button", { name: "Back to Admin" }));
    expect(screen).toHavePathname("/admin");
    expect(await screen.findByLabelText(ROW_NAME)).toBeOnTheScreen();
  });

  it("shows everything about the application to an admin who opens it from a link", async () => {
    await signedIn();
    admin.application.mockResolvedValue(detail({ status: "REJECTED", rejectReason: "Too blurry", reviewedAt: "2026-12-04T10:00:00.000+08:00", profileStatus: "SUSPENDED" }));
    await open(DETAIL_URL);
    expect(await screen.findByLabelText("Username: tan_ah_kow")).toBeOnTheScreen();
    expect(screen).toHavePathname(DETAIL_URL);
    fact("Trade", "Plumber");
    fact("Licence type", "PUB");
    fact("Licence number", "PUB-123");
    fact("Date applied", "3 Dec 2026, 9:02am");
    fact("Date reviewed", "4 Dec 2026, 10:00am");
    fact("Rejection reason", "Too blurry");
    expect(screen.getByText("Rejected")).toBeOnTheScreen();
    expect(screen.getByText("This handyman is suspended")).toBeOnTheScreen();
    expect(screen.getByText("PDF · 332 KB")).toBeOnTheScreen();
  });

  it.each([
    [undefined, "Log in to review handyman applications."],
    ["CUSTOMER", "Only admin accounts can review applications."],
    ["TECHNICIAN", "Only admin accounts can review applications."],
  ] as const)("asks nothing of the API for %s", async (type, message) => {
    if (type) await signedIn(type);
    await open(DETAIL_URL);
    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(admin.application).not.toHaveBeenCalled();
  });

  it.each(["/admin/short", "/admin/bad%20id!!", "/admin/waytoolongid"])("%s is not found, without a request", async (url) => {
    await signedIn();
    await open(url);
    expect(await screen.findByText("Application not found")).toBeOnTheScreen();
    expect(admin.application).not.toHaveBeenCalled();
  });

  it("says an application that doesn't exist is not found", async () => {
    await signedIn();
    admin.application.mockRejectedValue(new ApiError(404, "entity_not_found", "Application not found"));
    await open(DETAIL_URL);
    expect(await screen.findByText("Application not found")).toBeOnTheScreen();
  });

  it("explains refused access, with nothing to retry", async () => {
    await signedIn();
    admin.application.mockRejectedValue(new ApiError(403, "forbidden_access", "Forbidden"));
    await open(DETAIL_URL);
    expect(await screen.findByText("Your account doesn’t have admin access")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });

  it("offers to try again when storage is unavailable", async () => {
    await signedIn();
    admin.application.mockRejectedValueOnce(new ApiError(503, "storage_unavailable", "x"));
    await open(DETAIL_URL);
    expect(await screen.findByText("Licence files can’t be reached right now. Try again later.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByLabelText("Email: tan@example.test")).toBeOnTheScreen();
  });

  it.each([
    ["LOCKSMITH", "NONE", "Locksmiths don’t need a licence file."],
    ["PLUMBER", "PUB", "No licence file was attached."],
  ] as const)("says why a %s application shows no file", async (trade, licenceType, message) => {
    await signedIn();
    admin.application.mockResolvedValue(detail({ trade, licenceType, hasDocument: false, document: null }));
    await open(DETAIL_URL);
    expect(await screen.findByText(message)).toBeOnTheScreen();
  });

  it("opens a PDF straight away while its link is good", async () => {
    await signedIn();
    await open(DETAIL_URL);
    await fireEvent.press(await screen.findByRole("button", { name: "Open PDF" }));
    expect(openURL).toHaveBeenCalledWith("http://api.test/files/tok1.sig");
    expect(admin.application).toHaveBeenCalledTimes(1);
  });

  it("gets a new link before opening a PDF whose link has run out", async () => {
    await signedIn();
    await open(DETAIL_URL);
    const button = await screen.findByRole("button", { name: "Open PDF" });
    const later = Date.now() + 301_000;
    jest.spyOn(Date, "now").mockReturnValue(later);
    admin.application.mockResolvedValue(detail({ document: { ...PDF, url: "/files/tok2.sig" } }));
    await fireEvent.press(button);
    expect(admin.application).toHaveBeenCalledTimes(2);
    expect(openURL).toHaveBeenCalledTimes(1);
    expect(openURL).toHaveBeenCalledWith("http://api.test/files/tok2.sig");
  });

  it("says when the PDF can't be opened", async () => {
    await signedIn();
    openURL.mockRejectedValue(new Error("no browser"));
    await open(DETAIL_URL);
    await fireEvent.press(await screen.findByRole("button", { name: "Open PDF" }));
    expect(await screen.findByText("Couldn’t open the PDF. Try again.")).toBeOnTheScreen();
  });

  it("gets one new link by itself when a photo fails, then leaves it to the admin", async () => {
    await signedIn();
    admin.application.mockResolvedValue(detail({ document: PHOTO }));
    await open(DETAIL_URL);
    const photo = () => screen.getByLabelText("Licence photo");
    await screen.findByLabelText("Licence photo");
    expect(photo().props.source).toEqual({ uri: "http://api.test/files/photo1.sig" });
    admin.application.mockResolvedValue(detail({ document: { ...PHOTO, url: "/files/photo2.sig" } }));
    await fireEvent(photo(), "error");
    expect(admin.application).toHaveBeenCalledTimes(2);
    expect(photo().props.source).toEqual({ uri: "http://api.test/files/photo2.sig" });
    await fireEvent(photo(), "error");
    expect(screen.getByText("Couldn’t load the photo")).toBeOnTheScreen();
    expect(admin.application).toHaveBeenCalledTimes(2);
    admin.application.mockResolvedValue(detail({ document: { ...PHOTO, url: "/files/photo3.sig" } }));
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(photo().props.source).toEqual({ uri: "http://api.test/files/photo3.sig" });
  });

  it("throws the detail away when the session ends, and shows the next account nothing", async () => {
    await signedIn();
    await open(DETAIL_URL);
    await screen.findByLabelText("Email: tan@example.test");
    await act(async () => router.navigate("/profile"));
    await fireEvent.press(await screen.findByRole("button", { name: "Log out" }));
    await act(async () => router.navigate("/admin/Ap12abCD"));
    expect(await screen.findByText("Log in to review handyman applications.")).toBeOnTheScreen();
    expect(screen.queryByText("tan@example.test")).toBeNull();
  });
});

describe("reviewing", () => {
  const APPROVED: AdminApplication = row({ status: "APPROVED", reviewedAt: "2026-12-05T10:00:00.000+08:00" });
  const REJECTED: AdminApplication = row({ status: "REJECTED", rejectReason: "Too blurry", reviewedAt: "2026-12-05T10:00:00.000+08:00" });
  const button = (name: string) => screen.getByRole("button", { name });
  const reasonField = () => screen.getByLabelText("Reason for rejection");
  const approveCard = () => screen.getByRole("radio", { name: /^Approve\./ });
  const rejectCard = () => screen.getByRole("radio", { name: /^Reject\./ });
  const panel = () => screen.queryByTestId("decision-panel");

  async function openDetail(over: Partial<AdminApplicationDetail> = {}) {
    await signedIn();
    admin.application.mockResolvedValue(detail(over));
    await open(DETAIL_URL);
    await screen.findByLabelText("Email: tan@example.test");
  }
  // renderRouter runs on fake timers.
  const arm = () => act(async () => void jest.advanceTimersByTime(CONFIRM_ARM_MS));
  /** Presses a dialog's confirm button once it will listen. */
  async function confirm(name: "Yes, approve" | "Yes, reject") {
    await arm();
    await fireEvent.press(button(name));
  }
  const nameTick = () => screen.getByRole("checkbox", { name: "The full name matches the licence" });
  const YEAR = String(new Date().getFullYear() + 2);
  async function typeExpiry(day = "5", month = "3", year = YEAR) {
    await fireEvent.changeText(screen.getByLabelText("Day"), day);
    await fireEvent.changeText(screen.getByLabelText("Month"), month);
    await fireEvent.changeText(screen.getByLabelText("Year"), year);
  }
  async function askToApprove() {
    await fireEvent.press(approveCard());
    // Typed once: it stays while switching between the two decisions.
    await typeExpiry();
    await fireEvent.press(nameTick());
    await fireEvent.press(button("Approve application"));
  }
  async function reject(reason: string) {
    await fireEvent.press(rejectCard());
    await fireEvent.changeText(reasonField(), reason);
    await fireEvent.press(button("Reject application"));
  }

  it("approves after a confirmation and updates the page from the answer, without loading again", async () => {
    await openDetail();
    admin.approve.mockResolvedValue(APPROVED);
    await askToApprove();
    expect(screen.getByText(`tan_ah_kow will be approved as a plumber, with a licence valid until 5 March ${YEAR}. This can’t be undone in the app.`)).toBeOnTheScreen();
    expect(admin.approve).not.toHaveBeenCalled();
    await confirm("Yes, approve");
    expect(admin.approve).toHaveBeenCalledWith("Ap12abCD", "access-1", true, `${YEAR}-03-05`);
    expect(screen.getByText("Application approved")).toBeOnTheScreen();
    expect(screen.getByText("Approved")).toBeOnTheScreen();
    fact("Email", "tan@example.test");
    fact("Date reviewed", "5 Dec 2026, 10:00am");
    expect(button("Open PDF")).toBeOnTheScreen();
    expect(screen.queryByRole("radio")).toBeNull();
    expect(panel()).toBeNull();
    expect(admin.application).toHaveBeenCalledTimes(1);
  });

  it("shows the full name, and approves a plumber only once it is ticked as matching the licence", async () => {
    await openDetail();
    fact("Full name", "Tan Ah Kow");
    await fireEvent.press(approveCard());
    expect(nameTick()).not.toBeChecked();
    expect(button("Approve application")).toBeDisabled();
    await fireEvent.press(button("Approve application"));
    expect(screen.queryByText("Approve this application?")).toBeNull();
    await fireEvent.press(nameTick());
    expect(button("Approve application")).toBeEnabled();
    // Choosing again starts unticked.
    await fireEvent.press(rejectCard());
    await fireEvent.press(approveCard());
    expect(nameTick()).not.toBeChecked();
    expect(button("Approve application")).toBeDisabled();
  });

  it.each([
    ["nothing typed", "", "", "", "Please enter the full expiry date from the licence."],
    ["a day that doesn’t exist", "31", "2", "2099", "That date doesn’t seem to exist. Please check the day, month and year."],
    ["a date gone by", "1", "1", "2020", "That date has passed, so this licence has expired. Reject it and ask for a current one."],
    ["a mistyped year", "1", "1", "2099", "That’s more than 10 years away. Please check the year."],
  ])("won't approve a licence with %s as its expiry date", async (_what, day, month, year, message) => {
    await openDetail();
    await fireEvent.press(approveCard());
    await typeExpiry(day, month, year);
    await fireEvent.press(nameTick());
    await fireEvent.press(button("Approve application"));
    expect(screen.getByText(message)).toBeOnTheScreen();
    expect(screen.queryByText("Approve this application?")).toBeNull();
  });

  it("shows a refused expiry date under the field", async () => {
    await openDetail();
    admin.approve.mockRejectedValue(new ApiError(400, "invalid_request_expiresOn", "x", "expiresOn", "range"));
    await askToApprove();
    await confirm("Yes, approve");
    expect(screen.getByText("HandySG couldn’t accept that date. Please check it against the licence.")).toBeOnTheScreen();
  });

  it("asks for no tick for a locksmith", async () => {
    await openDetail({ trade: "LOCKSMITH", licenceType: "NONE", licenceNo: null, hasDocument: false, document: null });
    admin.approve.mockResolvedValue(APPROVED);
    await fireEvent.press(approveCard());
    expect(screen.queryByRole("checkbox")).toBeNull();
    await fireEvent.press(button("Approve application"));
    await confirm("Yes, approve");
    expect(admin.approve).toHaveBeenCalledWith("Ap12abCD", "access-1", false, undefined);
  });

  it.each([
    ["a plumber", {}],
    ["a locksmith", { trade: "LOCKSMITH", licenceType: "NONE", licenceNo: null, hasDocument: false, document: null }],
  ] as const)("can't approve %s without a full name, and has the reason to reject it ready", async (_what, over) => {
    await openDetail({ ...over, realName: null });
    fact("Full name", "Not given");
    expect(screen.getByRole("radio", { name: "Approve. You can’t approve this: there’s no full name. Reject it so they can apply again." })).toBeDisabled();
    await fireEvent.press(rejectCard());
    expect(reasonField().props.value).toBe("Please apply again with your full name");
    admin.reject.mockResolvedValue(REJECTED);
    await fireEvent.press(button("Reject application"));
    await confirm("Yes, reject");
    expect(admin.reject).toHaveBeenCalledWith("Ap12abCD", "Please apply again with your full name", "access-1");
  });

  it("a suspended profile can't be approved but can be rejected", async () => {
    // Suspended is said first, even with the file missing too.
    await openDetail({ profileStatus: "SUSPENDED", hasDocument: false, document: null });
    expect(screen.getByRole("radio", { name: "Approve. You can’t approve this: the handyman profile is suspended." })).toBeDisabled();
    await fireEvent.press(approveCard());
    expect(approveCard()).not.toBeChecked();
    expect(panel()).toBeNull();
    await reject("No");
    expect(screen.getByText("tan_ah_kow will see that their plumber application was rejected, with your reason.")).toBeOnTheScreen();
  });

  it("can't approve a licensed trade without its file, but can approve a locksmith", async () => {
    await openDetail({ hasDocument: false, document: null });
    expect(screen.getByRole("radio", { name: "Approve. You can’t approve this: there’s no licence file." })).toBeDisabled();
    await screen.unmount();
    await tokenStore.clear();
    await openDetail({ trade: "LOCKSMITH", licenceType: "NONE", licenceNo: null, hasDocument: false, document: null });
    expect(screen.getByRole("radio", { name: "Approve. Their profile will show they’re approved as a locksmith" })).toBeEnabled();
  });

  it.each([
    ["approve", "Yes, approve"],
    ["reject", "Yes, reject"],
  ] as const)("the second tap of a double tap can't %s, on any opening", async (decision, name) => {
    await openDetail();
    admin[decision].mockImplementation(() => new Promise(() => {}));
    const ask = () => (decision === "approve" ? askToApprove() : reject("Too blurry"));
    await ask();
    await fireEvent.press(button(name));
    expect(button(name)).toBeDisabled();
    await arm();
    expect(button(name)).toBeEnabled();
    // Cancel needs no wait, and the next opening waits again.
    await fireEvent.press(button(decision === "approve" ? "Go back and check" : "Cancel"));
    await fireEvent.press(button(decision === "approve" ? "Approve application" : "Reject application"));
    await fireEvent.press(button(name));
    expect(admin[decision]).not.toHaveBeenCalled();
    await confirm(name);
    expect(admin[decision]).toHaveBeenCalledTimes(1);
  });

  it("offers the two decisions with neither chosen", async () => {
    await openDetail();
    expect(screen.getByRole("header", { name: "Decision" })).toBeOnTheScreen();
    expect(screen.getByLabelText("Decision").props.accessibilityRole).toBe("radiogroup");
    expect(screen.getAllByRole("radio").map((r) => r.props.accessibilityLabel)).toEqual([
      "Approve. Their profile will show they’re approved as a plumber",
      "Reject. Give a reason the applicant will see",
    ]);
    expect(approveCard()).not.toBeChecked();
    expect(rejectCard()).not.toBeChecked();
    expect(panel()).toBeNull();
    expect(screen.queryByRole("button", { name: "Approve application" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Reject application" })).toBeNull();
    expect(screen.queryByLabelText("Reason for rejection")).toBeNull();
  });

  it("shows only the chosen decision's panel, keeping the reason and forgetting the complaint", async () => {
    await openDetail();
    await fireEvent.press(approveCard());
    expect(approveCard()).toBeChecked();
    expect(rejectCard()).not.toBeChecked();
    await fireEvent.press(nameTick());
    expect(button("Approve application")).toBeEnabled();
    expect(screen.queryByLabelText("Reason for rejection")).toBeNull();
    expect(screen.queryByRole("button", { name: "Reject application" })).toBeNull();

    await fireEvent.press(rejectCard());
    expect(rejectCard()).toBeChecked();
    expect(approveCard()).not.toBeChecked();
    expect(reasonField().props.autoFocus).toBeFalsy();
    expect(screen.queryByRole("button", { name: "Approve application" })).toBeNull();
    await fireEvent.press(button("Reject application"));
    expect(screen.getByText("Enter a reason.")).toBeOnTheScreen();
    // The chosen card again: nothing changes.
    await fireEvent.press(rejectCard());
    expect(rejectCard()).toBeChecked();
    expect(screen.getByText("Enter a reason.")).toBeOnTheScreen();

    await fireEvent.press(approveCard());
    await fireEvent.press(rejectCard());
    expect(screen.getByText("The applicant will see this. 0/500")).toBeOnTheScreen();
    expect(screen.queryByText("Enter a reason.")).toBeNull();
    await fireEvent.changeText(reasonField(), "Too blurry");
    await fireEvent.press(approveCard());
    await fireEvent.press(rejectCard());
    expect(reasonField().props.value).toBe("Too blurry");
  });

  it("starts afresh, but with the reason, after the page is left and returned to", async () => {
    await openDetail();
    await reject("Too blurry");
    expect(screen.getByText("Reject this application?")).toBeOnTheScreen();
    await act(async () => router.push("/language"));
    await act(async () => router.back());
    expect(screen).toHavePathname(DETAIL_URL);
    expect(screen.queryByText("Reject this application?")).toBeNull();
    expect(rejectCard()).not.toBeChecked();
    expect(panel()).toBeNull();
    await fireEvent.press(rejectCard());
    expect(reasonField().props.value).toBe("Too blurry");
  });

  it("carries neither choice nor reason to another application", async () => {
    await openDetail();
    await fireEvent.press(rejectCard());
    await fireEvent.changeText(reasonField(), "Too blurry");
    admin.application.mockResolvedValue(detail({ id: "Zz98yxWV", applicant: { ...DETAIL.applicant, email: "lim@example.test" } }));
    await act(async () => router.setParams({ id: "Zz98yxWV" }));
    expect(await screen.findByLabelText("Email: lim@example.test")).toBeOnTheScreen();
    expect(rejectCard()).not.toBeChecked();
    expect(panel()).toBeNull();
    await fireEvent.press(rejectCard());
    expect(reasonField().props.value).toBe("");
  });

  it("drops the choice and its dialog if approving becomes impossible", async () => {
    await openDetail({ document: PHOTO });
    await askToApprove();
    expect(screen.getByText("Approve this application?")).toBeOnTheScreen();
    admin.application.mockResolvedValue(detail({ document: PHOTO, profileStatus: "SUSPENDED" }));
    await fireEvent(screen.getByLabelText("Licence photo", { includeHiddenElements: true }), "error");
    expect(screen.queryByText("Approve this application?")).toBeNull();
    expect(approveCard()).toBeDisabled();
    expect(approveCard()).not.toBeChecked();
    expect(panel()).toBeNull();
    // Possible again: still for the admin to choose.
    admin.application.mockResolvedValue(detail({ document: PHOTO }));
    await act(async () => router.push("/language"));
    await act(async () => router.back());
    expect(approveCard()).toBeEnabled();
    expect(approveCard()).not.toBeChecked();
  });

  it("scrolls to the panel only once the admin chooses, and again for the keyboard", async () => {
    const scrollToEnd = jest.mocked(ScrollView.prototype.scrollToEnd);
    const listen = jest.spyOn(Keyboard, "addListener");
    // renderRouter runs on fake timers.
    const frame = () => act(async () => void jest.advanceTimersByTime(50));
    await openDetail();
    scrollToEnd.mockClear();
    await frame();
    expect(scrollToEnd).not.toHaveBeenCalled();
    await fireEvent.press(rejectCard());
    await fireEvent(panel()!, "layout");
    await frame();
    expect(scrollToEnd).toHaveBeenCalledTimes(1);
    const keyboardShown = () => act(async () => listen.mock.calls.filter(([name]) => name === "keyboardDidShow").forEach(([, f]) => f({} as never)));
    await keyboardShown();
    await frame();
    expect(scrollToEnd).toHaveBeenCalledTimes(1);
    await fireEvent(reasonField(), "focus");
    await keyboardShown();
    await frame();
    expect(scrollToEnd).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["", "Enter a reason."],
    ["   ", "Enter a reason."],
    ["x".repeat(501), "Keep the reason to 500 characters or fewer."],
  ])("checks the reason %# before asking to confirm", async (reason, message) => {
    await openDetail();
    await fireEvent.press(rejectCard());
    expect(screen.getByText("The applicant will see this. 0/500")).toBeOnTheScreen();
    await reject(reason);
    expect(screen.getByText(message)).toBeOnTheScreen();
    expect(screen.queryByText("Reject this application?")).toBeNull();
    expect(admin.reject).not.toHaveBeenCalled();
  });

  it("rejects with the trimmed reason after a confirmation", async () => {
    await openDetail();
    admin.reject.mockResolvedValue(REJECTED);
    await reject("  Too blurry ");
    expect(screen.getByText("The applicant will see this. 10/500")).toBeOnTheScreen();
    expect(screen.getByText("tan_ah_kow will see that their plumber application was rejected, with your reason. They can apply again.")).toBeOnTheScreen();
    await confirm("Yes, reject");
    expect(admin.reject).toHaveBeenCalledWith("Ap12abCD", "Too blurry", "access-1");
    expect(screen.getByText("Application rejected")).toBeOnTheScreen();
    fact("Rejection reason", "Too blurry");
    fact("Email", "tan@example.test");
    expect(admin.application).toHaveBeenCalledTimes(1);
  });

  it("sends one decision however fast it's tapped", async () => {
    await openDetail();
    admin.approve.mockImplementation(() => new Promise(() => {}));
    await askToApprove();
    await arm();
    const yes = button("Yes, approve");
    await act(async () => {
      void fireEvent.press(yes);
      void fireEvent.press(yes);
    });
    expect(admin.approve).toHaveBeenCalledTimes(1);
    expect(button("Approve application")).toBeDisabled();
    expect(approveCard()).toBeDisabled();
    expect(approveCard()).toBeChecked();
    expect(rejectCard()).toBeDisabled();
  });

  it("when someone else decided first, says so and shows it as it is now", async () => {
    await openDetail();
    admin.approve.mockRejectedValue(new ApiError(409, "conflict", "This application is no longer pending"));
    admin.application.mockResolvedValue(detail({ ...REJECTED, applicant: DETAIL.applicant }));
    await askToApprove();
    await confirm("Yes, approve");
    expect(screen.getByText("This application is no longer pending")).toBeOnTheScreen();
    fact("Rejection reason", "Too blurry");
    expect(screen.queryByRole("radio")).toBeNull();
    expect(admin.application).toHaveBeenCalledTimes(2);
  });

  it("after a conflict, clears the choice but keeps the reason, and clears the notice on choosing", async () => {
    await openDetail();
    admin.reject.mockRejectedValue(new ApiError(409, "conflict", "Something changed"));
    await reject("Too blurry");
    await confirm("Yes, reject");
    expect(screen.getByText("Something changed")).toBeOnTheScreen();
    expect(admin.application).toHaveBeenCalledTimes(2);
    expect(rejectCard()).not.toBeChecked();
    expect(panel()).toBeNull();
    await fireEvent.press(rejectCard());
    expect(screen.queryByText("Something changed")).toBeNull();
    expect(reasonField().props.value).toBe("Too blurry");
  });

  it.each([
    new ApiError(0, CLIENT_ERROR.network, "Can't reach HandySG."),
    new ApiError(500, "internal_error", "x"),
    new ApiError(400, "invalid_request", "Invalid request"),
  ])("keeps the choice and reason after %p", async (error) => {
    await openDetail();
    admin.reject.mockRejectedValue(error);
    await reject("Too blurry");
    await confirm("Yes, reject");
    expect(screen.getByText("Couldn’t reject")).toBeOnTheScreen();
    expect(rejectCard()).toBeChecked();
    expect(reasonField().props.value).toBe("Too blurry");
  });

  it("keeps the reason after a timeout", async () => {
    await openDetail();
    admin.reject.mockRejectedValue(new ApiError(0, CLIENT_ERROR.timeout, "slow"));
    await reject("Too blurry");
    await confirm("Yes, reject");
    expect(screen.getByText("HandySG didn’t answer in time, so your decision may not have been saved. Try again.")).toBeOnTheScreen();
    expect(rejectCard()).toBeChecked();
    expect(reasonField().props.value).toBe("Too blurry");
    expect(button("Reject application")).toBeEnabled();
  });

  it("words the server's complaint about the reason", async () => {
    await openDetail();
    admin.reject.mockRejectedValue(new ApiError(400, "invalid_request_reason", "Invalid request", "reason", "length"));
    await reject("Too blurry");
    await confirm("Yes, reject");
    expect(screen.getByText("Keep the reason to 500 characters or fewer.")).toBeOnTheScreen();
    expect(screen.queryByText("Invalid request")).toBeNull();
  });

  it.each([
    [new ApiError(404, "entity_not_found", "Application not found"), "Application not found"],
    [new ApiError(403, "forbidden_access", "Forbidden"), "Your account doesn’t have admin access"],
    [new ApiError(403, "account_suspended", "This account has been suspended. Please contact support."), "This account has been suspended. Please contact support."],
  ])("drops the application when deciding answers %p", async (error, message) => {
    await openDetail();
    admin.approve.mockRejectedValue(error);
    await askToApprove();
    await confirm("Yes, approve");
    expect(screen.getByText(message)).toBeOnTheScreen();
    expect(screen.queryByText("tan@example.test")).toBeNull();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });
});
