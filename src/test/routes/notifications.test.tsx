// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
import { fireEvent, screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { jobsApi } from "@/api/jobs";
import { notificationsApi, type JobNotification, type LicenceNotification } from "@/api/notifications";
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

const notice = (over: Partial<JobNotification> = {}): JobNotification => ({
  kind: "JOB",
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

  it("opens the job for 'You were chosen' and My offers for the other two", async () => {
    api.list.mockResolvedValue({
      unread: 0,
      items: [notice({ side: "HANDYMAN", type: "OFFER_CHOSEN", read: true }), notice({ id: "Nt000002", side: "HANDYMAN", type: "OFFER_NOT_CHOSEN", read: true })],
    });
    await renderRouter(appRoutes, { initialUrl: "/notifications" });
    expect(await screen.findByRole("link", { name: /^You were chosen/ })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: /^The customer chose another handyman/ }));
    expect(screen).toHavePathname("/work");
    expect(screen).toHaveSearchParams(expect.objectContaining({ view: "offers" }));
  });

  it("a new open job (JOB_OPEN) says only the trade and opens Work on the open jobs", async () => {
    api.list.mockResolvedValue({ unread: 0, items: [notice({ side: "HANDYMAN", by: "SYSTEM", type: "JOB_OPEN", read: true })] });
    await renderRouter(appRoutes, { initialUrl: "/notifications" });
    await fireEvent.press(await screen.findByRole("link", { name: /^A new plumber job is open/ }));
    expect(screen).toHavePathname("/work");
    expect(screen).toHaveSearchParams(expect.objectContaining({ view: "available" }));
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
    api.list.mockResolvedValue({ unread: 0, items: [notice({ type: "SOMETHING_NEW" as JobNotification["type"] })] });
    await renderRouter(appRoutes, { initialUrl: "/notifications" });
    expect(await screen.findByRole("link", { name: /^New\. Your job was updated/ })).toBeOnTheScreen();
  });

  describe("licence notices", () => {
    const licence = (over: Partial<LicenceNotification> = {}): LicenceNotification => ({ kind: "LICENCE", id: "Nt000009", type: "APPROVED", trade: "PLUMBER", at: "2026-12-04T10:00:00+08:00", read: false, ...over });

    it("lists one beside job notices, and counts it as new", async () => {
      api.list.mockResolvedValue({ unread: 2, items: [licence(), notice()] });
      await renderRouter(appRoutes, { initialUrl: "/notifications" });
      expect(await screen.findByRole("link", { name: /^New\. Your plumber licence was approved\. Plumber licence/ })).toBeOnTheScreen();
      expect(screen.getByRole("link", { name: /^New\. Your plumber sent a quote/ })).toBeOnTheScreen();
      expect(screen.getByText("2 new")).toBeOnTheScreen();
    });

    it("marks it read by id and opens the application", async () => {
      api.list.mockResolvedValue({ unread: 1, items: [licence({ type: "REJECTED" })] });
      await renderRouter(appRoutes, { initialUrl: "/notifications" });
      await fireEvent.press(await screen.findByRole("link", { name: /was not approved\. Open the application to see why/ }));
      expect(api.markRead).toHaveBeenCalledWith(["Nt000009"], "access-1");
      expect(screen).toHavePathname("/handyman");
    });

    it("words a type it doesn't know", async () => {
      api.list.mockResolvedValue({ unread: 0, items: [licence({ type: "SOMETHING_NEW" as LicenceNotification["type"], read: true })] });
      await renderRouter(appRoutes, { initialUrl: "/notifications" });
      expect(await screen.findByRole("link", { name: /^Your plumber licence was updated/ })).toBeOnTheScreen();
    });
  });
});
