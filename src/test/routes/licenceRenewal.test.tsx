// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
import { fireEvent, screen } from "@testing-library/react-native";
import * as DocumentPicker from "expo-document-picker";
import { renderRouter } from "expo-router/testing-library";
import { ApiError } from "@/api/ApiError";
import { authApi } from "@/api/auth";
import { handymanApi, type HandymanApplication } from "@/api/handyman";
import { tokenStore } from "@/auth/tokenStore";
import { clearHandymanCache } from "@/features/handyman/useHandymanApplications";
import { tokens } from "@/test/authApiMock";
import { approval } from "@/test/workSetup";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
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
const documents = DocumentPicker.getDocumentAsync as jest.Mock;
const pickedFile = () => ({ canceled: false, assets: [{ uri: "file:///cache/renewed.pdf", name: "renewed.pdf", mimeType: "application/pdf", size: 340_000 }] });
const auth = authApi as jest.Mocked<typeof authApi>;
const handyman = handymanApi as jest.Mocked<typeof handymanApi>;

const licence = (over: Partial<HandymanApplication> = {}) => approval({ expiresOn: "2099-03-03", ...over });
const renewal = (over: Partial<HandymanApplication> = {}) => approval({ id: "Ren00001", status: "PENDING", renewal: true, reviewedAt: null, createdAt: "2099-01-10T09:00:00+08:00", ...over });

async function start(url: string, ...applications: HandymanApplication[]) {
  await tokenStore.set("refresh-1");
  auth.refresh.mockResolvedValue(tokens());
  handyman.applications.mockResolvedValue(applications);
  await renderRouter(appRoutes, { initialUrl: url });
}

beforeEach(async () => {
  jest.clearAllMocks();
  Object.values(auth).forEach((f) => f.mockReset());
  auth.listAddresses.mockResolvedValue([]);
  Object.values(handyman).forEach((f) => f.mockReset());
  (handyman.summary as jest.Mock).mockReturnValue(new Promise(() => {}));
  documents.mockReset();
  clearHandymanCache();
  await tokenStore.clear();
});

describe("/handyman with renewals", () => {
  it("offers Renew licence with the expiry in plain words when the server says canRenew", async () => {
    await start("/handyman", licence({ canRenew: true }));
    expect(await screen.findByLabelText(/^Licence expires on: 3 Mar 2099 \(in \d+ days\)$/)).toBeOnTheScreen();
    expect(screen.getByText("Approved")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Renew your plumber licence" })).toBeOnTheScreen();
  });

  it("offers no renew action without canRenew, and treats the missing fields of an older server as false", async () => {
    await start("/handyman", licence());
    expect(await screen.findByText("Approved")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /^Renew/ })).toBeNull();
    expect(screen.queryByText(/Renewal/)).toBeNull();
  });

  it("shows a pending renewal nested under the approved licence, with no button", async () => {
    await start("/handyman", renewal(), licence({ renewalPending: true }));
    expect(await screen.findByText("Renewal under review. Your current licence keeps working until 3 Mar 2099.")).toBeOnTheScreen();
    expect(screen.getByText("Approved")).toBeOnTheScreen();
    expect(screen.getAllByText("Pending review")).toHaveLength(1);
    expect(screen.getByRole("header", { name: "Renewal" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /Renew/ })).toBeNull();
    // One card for the trade, not two.
    expect(screen.getAllByLabelText("Trade: Plumber")).toHaveLength(1);
  });

  it("says a renewal is under review when only the flag is known", async () => {
    await start("/handyman", licence({ renewalPending: true }));
    expect(await screen.findByText("Renewal under review")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /Renew/ })).toBeNull();
  });

  it("shows an expired licence with a renewal under review instead of Apply again", async () => {
    await start("/handyman", renewal(), licence({ status: "EXPIRED", expiresOn: "2026-12-01", renewalPending: true }));
    expect(await screen.findByText("Expired")).toBeOnTheScreen();
    expect(screen.getAllByText(/Renewal under review/).length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: /^Apply again/ })).toBeNull();
  });

  it("shows why a renewal was rejected, with Renew again", async () => {
    await start("/handyman", renewal({ status: "REJECTED", rejectReason: "The photo is too blurry to read.", canReapply: true }), licence({ canRenew: true }));
    expect(await screen.findByLabelText("Reason: The photo is too blurry to read.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Renew your plumber licence again" })).toBeOnTheScreen();
  });

  it("renews through the same form and endpoint, then returns to the refreshed list", async () => {
    await start("/handyman", licence({ canRenew: true }));
    await fireEvent.press(await screen.findByRole("button", { name: "Renew your plumber licence" }));
    expect((await screen.findAllByRole("header", { name: "Renew your plumber licence" })).length).toBeGreaterThan(0);
    expect(screen.getByText("Your current licence keeps working until it expires.")).toBeOnTheScreen();
    expect(screen.queryByRole("radio")).toBeNull();

    await fireEvent.changeText(screen.getByLabelText("PUB licence number"), "PUB-2");
    documents.mockResolvedValue(pickedFile());
    await fireEvent.press(screen.getByRole("button", { name: "Choose file" }));
    expect(await screen.findByText("renewed.pdf")).toBeOnTheScreen();
    const sent = renewal({ licenceNo: "PUB-2" });
    handyman.apply.mockResolvedValue(sent);
    handyman.applications.mockResolvedValue([sent, licence({ renewalPending: true })]);
    await fireEvent.press(screen.getByRole("button", { name: "Submit renewal" }));

    expect(handyman.apply).toHaveBeenCalledWith({ trade: "PLUMBER", realName: "Samuel Tan", licenceNo: "PUB-2", licenceFile: expect.objectContaining({ uri: "file:///cache/renewed.pdf" }) }, "access-1");
    expect(await screen.findByText(/^Renewal under review\. Your current licence keeps working until/)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Submit renewal" })).toBeNull();
  });

  it("opens the renewal form from a licence's page, and shows a 409 in words", async () => {
    await start("/handyman/plumber", licence({ canRenew: true }));
    await fireEvent.press(await screen.findByRole("button", { name: "Renew your plumber licence" }));
    expect((await screen.findAllByRole("header", { name: "Renew your plumber licence" })).length).toBeGreaterThan(0);
    await fireEvent.changeText(screen.getByLabelText("PUB licence number"), "PUB-2");
    documents.mockResolvedValue(pickedFile());
    await fireEvent.press(screen.getByRole("button", { name: "Choose file" }));
    await screen.findByText("renewed.pdf");
    handyman.apply.mockRejectedValue(new ApiError(409, "conflict", "You can renew this licence within 60 days of its expiry"));
    await fireEvent.press(screen.getByRole("button", { name: "Submit renewal" }));
    expect(await screen.findByText("You can renew this licence within 60 days of its expiry")).toBeOnTheScreen();
    expect(screen.queryByText("You’ve already applied for this trade")).toBeNull();
  });

  it("keeps the licence page approved while a renewal is pending, and gives no renew button", async () => {
    await start("/handyman/plumber", renewal(), licence({ renewalPending: true }));
    expect(await screen.findByText("Approved")).toBeOnTheScreen();
    expect(screen.getByText("Renewal under review. Your current licence keeps working until 3 Mar 2099.")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /Renew/ })).toBeNull();
  });

  it("Profile still says approved, not pending, with a renewal row", async () => {
    await start("/profile", renewal(), licence({ renewalPending: true }));
    expect(await screen.findByRole("button", { name: /^Plumber, approved/ })).toBeOnTheScreen();
    expect(screen.queryByText("Plumber application")).toBeNull();
  });

  it("offers only Renew again, not also Renew licence, when a rejected renewal may be sent again", async () => {
    const rejected = renewal({ status: "REJECTED", rejectReason: "Blurry", canReapply: true });
    await start("/handyman", rejected, licence({ canRenew: true }));
    expect(await screen.findByRole("button", { name: "Renew your plumber licence again" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Renew your plumber licence" })).toBeNull();
  });

  it("on the licence page too", async () => {
    const rejected = renewal({ status: "REJECTED", rejectReason: "Blurry", canReapply: true });
    await start("/handyman/plumber", rejected, licence({ canRenew: true }));
    expect(await screen.findByRole("button", { name: "Renew again" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Renew licence" })).toBeNull();
  });

  it("offers an expired licence only Apply again, keeping a rejected renewal's reason read-only", async () => {
    const rejected = renewal({ status: "REJECTED", rejectReason: "Blurry", canReapply: true });
    const expired = licence({ status: "EXPIRED", expiresOn: "2026-12-01", canReapply: true });
    await start("/handyman", rejected, expired);
    expect(await screen.findByRole("button", { name: "Apply again as a plumber" })).toBeOnTheScreen();
    expect(screen.getByLabelText("Reason: Blurry")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /Renew/ })).toBeNull();
  });

  it("on the licence page, an expired licence has no Renew again", async () => {
    const rejected = renewal({ status: "REJECTED", rejectReason: "Blurry", canReapply: true });
    await start("/handyman/plumber", rejected, licence({ status: "EXPIRED", expiresOn: "2026-12-01", canReapply: true }));
    expect(await screen.findByRole("button", { name: "Apply again" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /Renew/ })).toBeNull();
  });

  it("says Renewal under review once for an expired licence", async () => {
    await start("/handyman", renewal(), licence({ status: "EXPIRED", expiresOn: "2026-12-01", renewalPending: true }));
    expect(await screen.findByText(/^Renewal under review\./)).toBeOnTheScreen();
    expect(screen.getAllByText(/Renewal under review/)).toHaveLength(1);
  });

  it("titles the page Renew your plumber licence in renew mode", async () => {
    await start("/handyman?renew=plumber", licence({ canRenew: true }));
    expect(await screen.findByRole("button", { name: "Submit renewal" })).toBeOnTheScreen();
    expect(screen.getAllByRole("header", { name: "Renew your plumber licence" }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("header", { name: "Apply to be a handyman" })).toBeNull();
  });
});
