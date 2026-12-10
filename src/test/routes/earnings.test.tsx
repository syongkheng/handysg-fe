// The Wallet tab's earnings for handymen and the stats card on Profile.
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { ApiError } from "@/api/ApiError";
import { handymanApi, type Earnings, type HandymanSummary } from "@/api/handyman";
import { approval, resetWork, signInHandyman } from "@/test/workSetup";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(), summary: jest.fn() } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());
const api = handymanApi as jest.Mocked<typeof handymanApi>;

const earnings = (over: Partial<Earnings> = {}): Earnings => ({
  currency: "SGD",
  thisWeekCents: 15000,
  thisMonthCents: 123450,
  allTimeCents: 523450,
  jobsThisWeek: 1,
  jobsThisMonth: 3,
  jobsTotal: 9,
  items: [{ jobId: "Jb12abCD", trade: "PLUMBER", completedAt: "2026-12-08T10:00:00+08:00", totalCents: 15000, callOutFeeCents: 3500, labourCents: 10000, partsCents: 1500 }],
  ...over,
});
const summary = (over: Partial<HandymanSummary> = {}): HandymanSummary => ({
  jobsCompleted: 9,
  rating: { average: 4.8, count: 5 },
  licences: [{ trade: "PLUMBER", status: "APPROVED", expiresOn: "2030-01-01" }],
  ...over,
});

beforeEach(async () => {
  await resetWork();
  api.earnings.mockReset();
  api.summary.mockReset();
  api.earnings.mockResolvedValue(earnings());
  api.summary.mockResolvedValue(summary());
});

describe("Wallet for a handyman", () => {
  it("shows quoted earnings, the honest note and the completed jobs", async () => {
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/wallet" });
    expect(await screen.findByText("Quoted earnings")).toBeOnTheScreen();
    expect(screen.getAllByText("S$150.00").length).toBeGreaterThan(0);
    expect(screen.getByText("S$1,234.50")).toBeOnTheScreen();
    expect(screen.getByText("S$5,234.50")).toBeOnTheScreen();
    expect(screen.getByText("3 jobs")).toBeOnTheScreen();
    expect(screen.getByText(/customers pay you directly/)).toBeOnTheScreen();
    expect(screen.getByText("Completed 8 Dec 2026")).toBeOnTheScreen();
    expect(screen.queryByText(/balance|payout|withdraw|credits/i)).toBeNull();
  });

  it("opens a job's breakdown when tapped", async () => {
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/wallet" });
    await fireEvent.press(await screen.findByRole("button", { name: /Plumber, 8 Dec 2026/ }));
    expect(await screen.findByText("Call-out fee")).toBeOnTheScreen();
    expect(screen.getByText("S$35.00")).toBeOnTheScreen();
    expect(screen.getByText("Labour")).toBeOnTheScreen();
    expect(screen.getByText("Parts")).toBeOnTheScreen();
  });

  it("says so when no job is completed yet", async () => {
    api.earnings.mockResolvedValue(earnings({ items: [], jobsTotal: 0, jobsThisWeek: 0, jobsThisMonth: 0, thisWeekCents: 0, thisMonthCents: 0, allTimeCents: 0 }));
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/wallet" });
    expect(await screen.findByText("No completed jobs yet")).toBeOnTheScreen();
    expect(screen.getByText("Jobs your customers confirm will show up here.")).toBeOnTheScreen();
  });

  it("shows a calm error with a retry", async () => {
    api.earnings.mockRejectedValueOnce(new ApiError(500, "server_error", "Something went wrong."));
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/wallet" });
    expect(await screen.findByText("Couldn’t load your earnings")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Quoted earnings")).toBeOnTheScreen();
  });

  it("falls back to the plain note if the API says suspended", async () => {
    api.earnings.mockRejectedValue(new ApiError(403, "forbidden", "No."));
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/wallet" });
    expect(await screen.findByText(/HandySG doesn’t take payment in the app yet\. Pay your handyman directly/)).toBeOnTheScreen();
    expect(screen.queryByText("Couldn’t load your earnings")).toBeNull();
  });

  it("keeps the plain note for a suspended handyman, without asking for earnings", async () => {
    (handymanApi.applications as jest.Mock).mockResolvedValue([approval({ suspended: true })]);
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/wallet" });
    expect(await screen.findByText(/Pay your handyman directly/)).toBeOnTheScreen();
    expect(api.earnings).not.toHaveBeenCalled();
  });

  it("keeps the plain note for a customer, without asking for earnings", async () => {
    (handymanApi.applications as jest.Mock).mockResolvedValue([]);
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/wallet" });
    expect(await screen.findByText(/Pay your handyman directly/)).toBeOnTheScreen();
    await waitFor(() => expect(handymanApi.applications).toHaveBeenCalled());
    expect(api.earnings).not.toHaveBeenCalled();
  });
});

describe("Profile stats card", () => {
  it("shows jobs completed, own rating and licence status", async () => {
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/profile" });
    expect(await screen.findByText("Your stats")).toBeOnTheScreen();
    expect(await screen.findByText("4.8 · 5 ratings")).toBeOnTheScreen();
    expect(screen.getByText("9")).toBeOnTheScreen();
    expect(screen.getByText("Approved")).toBeOnTheScreen();
    expect(screen.getByText("Licence valid until 1 Jan 2030")).toBeOnTheScreen();
  });

  it("says when there are no ratings yet, and flags an expired licence", async () => {
    api.summary.mockResolvedValue(summary({ rating: { average: null, count: 0 }, jobsCompleted: 0, licences: [{ trade: "ELECTRICIAN", status: "EXPIRED", expiresOn: "2026-01-01" }] }));
    await signInHandyman();
    (handymanApi.applications as jest.Mock).mockResolvedValue([approval({ trade: "ELECTRICIAN", status: "EXPIRED", expiresOn: "2026-01-01" })]);
    await renderRouter(appRoutes, { initialUrl: "/profile" });
    expect(await screen.findByText("No ratings yet")).toBeOnTheScreen();
    expect(screen.getAllByText("Expired").length).toBeGreaterThan(0);
    expect(screen.getByText("Licence was valid until 1 Jan 2026")).toBeOnTheScreen();
  });

  it("shows an error with a retry", async () => {
    api.summary.mockRejectedValueOnce(new ApiError(500, "server_error", "Something went wrong."));
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/profile" });
    expect(await screen.findByText("Couldn’t load your stats")).toBeOnTheScreen();
    await fireEvent.press(screen.getAllByRole("button", { name: "Try again" })[0]);
    expect(await screen.findByText("Your stats")).toBeOnTheScreen();
  });

  it("is not there for a customer", async () => {
    (handymanApi.applications as jest.Mock).mockResolvedValue([]);
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/profile" });
    await screen.findByRole("link", { name: "Apply to be a handyman" });
    expect(screen.queryByText("Your stats")).toBeNull();
    expect(api.summary).not.toHaveBeenCalled();
  });
});
