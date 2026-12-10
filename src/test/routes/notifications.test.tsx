// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
import { fireEvent, screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { jobsApi } from "@/api/jobs";
import { notificationsApi, type Notification } from "@/api/notifications";
import { customerJob } from "@/test/jobFixtures";
import { resetWork, signInHandyman } from "@/test/workSetup";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());
const jobs = jobsApi as jest.Mocked<typeof jobsApi>;
const api = notificationsApi as jest.Mocked<typeof notificationsApi>;

const notice = (over: Partial<Notification> = {}): Notification => ({
  id: "Nt000001",
  type: "QUOTE_SENT",
  jobId: "Jb12abCD",
  trade: "PLUMBER",
  side: "CUSTOMER",
  by: "HANDYMAN",
  reasonCode: null,
  at: "2026-11-22T11:48:00+08:00",
  read: false,
  ...over,
});

beforeEach(async () => {
  await resetWork();
  await signInHandyman();
  jobs.get.mockResolvedValue(customerJob());
  api.list.mockReset().mockResolvedValue({ unread: 1, items: [notice()] });
  api.markRead.mockReset().mockResolvedValue({ unread: 0 });
});

describe("notifications", () => {
  it("shows a dot on Home's bell and opens the list", async () => {
    await renderRouter(appRoutes, { initialUrl: "/" });
    await fireEvent.press(await screen.findByRole("button", { name: "Notifications, 1 new" }));
    expect(await screen.findByRole("link", { name: /^New\. Your plumber sent a quote/ })).toBeOnTheScreen();
    expect(screen).toHavePathname("/notifications");
  });

  it("has no dot with nothing new", async () => {
    api.list.mockResolvedValue({ unread: 0, items: [] });
    await renderRouter(appRoutes, { initialUrl: "/" });
    expect(await screen.findByRole("button", { name: "Notifications" })).toBeOnTheScreen();
    expect(screen.queryByTestId("unread-dot")).toBeNull();
  });

  it("marks one read and opens its job", async () => {
    await renderRouter(appRoutes, { initialUrl: "/notifications" });
    await fireEvent.press(await screen.findByRole("link", { name: /sent a quote/ }));
    expect(api.markRead).toHaveBeenCalledWith(["Nt000001"], "access-1");
    expect(screen).toHavePathname("/job/Jb12abCD");
    expect(await screen.findByRole("button", { name: "Back to Notifications" })).toBeOnTheScreen();
  });

  it("opens a handyman's notice on their side", async () => {
    api.list.mockResolvedValue({ unread: 0, items: [notice({ side: "HANDYMAN", type: "QUOTE_APPROVED", read: true })] });
    await renderRouter(appRoutes, { initialUrl: "/notifications" });
    await fireEvent.press(await screen.findByRole("link", { name: /^Your quote was approved/ }));
    expect(screen).toHavePathname("/work/Jb12abCD");
    expect(api.markRead).not.toHaveBeenCalled();
  });

  it("marks all as read", async () => {
    await renderRouter(appRoutes, { initialUrl: "/notifications" });
    await fireEvent.press(await screen.findByRole("button", { name: "Mark all as read" }));
    expect(api.markRead).toHaveBeenCalledWith(undefined, "access-1");
    expect(await screen.findByRole("link", { name: /^Your plumber sent a quote/ })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Mark all as read" })).toBeNull();
  });

  it("words a type it doesn't know", async () => {
    api.list.mockResolvedValue({ unread: 0, items: [notice({ type: "SOMETHING_NEW" as Notification["type"] })] });
    await renderRouter(appRoutes, { initialUrl: "/notifications" });
    expect(await screen.findByRole("link", { name: /^New\. Your job was updated/ })).toBeOnTheScreen();
  });
});
