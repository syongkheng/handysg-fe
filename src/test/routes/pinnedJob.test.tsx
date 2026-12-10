// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// The customer's Active job panel above the tab bar, the Jobs tab's "needs you" badge, and the shared jobs list.
import { act, fireEvent, screen, within } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { ApiError } from "@/api/ApiError";
import { jobsApi } from "@/api/jobs";
import { LIST_POLL_MS } from "@/features/jobs/useLiveData";
import { customerJob, handyman } from "@/test/jobFixtures";
import { resetWork, signInHandyman } from "@/test/workSetup";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());
const jobs = jobsApi as jest.Mocked<typeof jobsApi>;
const applications = jest.requireMock("@/api/handyman").handymanApi.applications as jest.Mock;

const accepted = (over: Parameters<typeof customerJob>[0] = {}) => customerJob({ status: "ACCEPTED", actions: ["CANCEL"], ...over });
const card = () => screen.queryByTestId("pinned-job");
const open = async (url = "/") => {
  await renderRouter(appRoutes, { initialUrl: url });
  await act(async () => {});
};

afterEach(() => jest.useRealTimers());

beforeEach(async () => {
  await resetWork();
  await signInHandyman();
  applications.mockResolvedValue([]);
});

describe("the Active job panel", () => {
  it("sits above the tab bar for an accepted job, on every tab, and opens the job", async () => {
    jobs.list.mockResolvedValue([accepted({ id: "Jb000001", visitStatus: "ON_THE_WAY", etaMinutes: 15 })]);
    jobs.get.mockResolvedValue(accepted({ id: "Jb000001" }));
    await open();
    const pinned = await screen.findByRole("button", { name: "Active job. Plumber. On the way, arriving in about 15 minutes. Samuel Tan. Opens the job." });
    expect(pinned).toBeOnTheScreen();
    const inside = within(screen.getByTestId("pinned-job"));
    expect(inside.getByText("Samuel Tan · Arriving in about 15 min")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Wallet" }));
    expect(card()).toBeOnTheScreen();
    await fireEvent.press(pinned);
    expect(screen).toHavePathname("/job/Jb000001");
    // A pushed page sits above the tabs, so the card isn't on it.
    expect(card()).toBeNull();
  });

  it("never shows the address, description, phone or licence number", async () => {
    jobs.list.mockResolvedValue([accepted({ description: "Leaking pipe, call 91234567" })]);
    await open();
    const inside = within(await screen.findByTestId("pinned-job"));
    expect(inside.queryByText(/Leaking pipe|91234567|ANG MO KIO|560406|PUB-12345|AMK Court/i)).toBeNull();
    expect(inside.getByText("Plumber · Samuel Tan")).toBeOnTheScreen();
  });

  it("shows nothing for open, finished or cancelled jobs, or no jobs", async () => {
    jobs.list.mockResolvedValue([customerJob({ status: "OPEN" }), customerJob({ id: "Jb2", status: "COMPLETED" }), customerJob({ id: "Jb3", status: "CANCELLED" })]);
    await open();
    expect(await screen.findByText("Your jobs")).toBeOnTheScreen();
    expect(card()).toBeNull();
  });

  it("shows nothing while loading and on a first error", async () => {
    jobs.list.mockReturnValue(new Promise(() => {}));
    await open();
    expect(card()).toBeNull();
  });

  it("shows nothing when the first load fails", async () => {
    jobs.list.mockRejectedValue(new ApiError(0, "network_error", "Can't reach HandySG."));
    await open();
    expect(card()).toBeNull();
  });

  it("names the handyman only while they are available; otherwise it asks for attention, never saying why", async () => {
    jobs.list.mockResolvedValue([accepted({ handyman: handyman({ available: false }) })]);
    await open();
    await screen.findByTestId("pinned-job");
    expect(screen.getByText("Plumber · Needs your attention")).toBeOnTheScreen();
    expect(screen.queryByText("Samuel Tan")).toBeNull();
    expect(screen.queryByText(/age|suspend/i)).toBeNull();
  });

  it("is the most pressing job, with a warning look when an answer is due, and counts the rest", async () => {
    jobs.list.mockResolvedValue([
      accepted({ id: "Jb1", trade: "ELECTRICIAN", status: "IN_PROGRESS" }),
      accepted({ id: "Jb2", status: "QUOTED", actions: ["APPROVE_QUOTE", "DECLINE_QUOTE", "CANCEL"] }),
    ]);
    jobs.get.mockResolvedValue(accepted({ id: "Jb2" }));
    await open();
    expect(await screen.findByRole("button", { name: "Needs you. Active job. Plumber. Quote to approve. Samuel Tan. Opens the job." })).toBeOnTheScreen();
    expect(screen.getByText("+1 more")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "1 more active job. Opens your jobs." }));
    expect(screen).toHavePathname("/jobs");
    expect(await screen.findByRole("header", { name: "Active" })).toBeOnTheScreen();
  });
});

describe("the Active job panel while refreshing", () => {
  it("keeps showing the last job when a refresh fails", async () => {
    jobs.list.mockResolvedValueOnce([accepted()]);
    jest.useFakeTimers();
    await renderRouter(appRoutes, { initialUrl: "/" });
    await act(async () => void (await jest.advanceTimersByTimeAsync(50)));
    expect(card()).not.toBeNull();
    jobs.list.mockRejectedValue(new Error("x"));
    await act(async () => void (await jest.advanceTimersByTimeAsync(LIST_POLL_MS)));
    expect(jobs.list).toHaveBeenCalledTimes(2);
    expect(card()).not.toBeNull();
  });
});

describe("the Jobs tab's 'needs you' badge", () => {
  it("counts jobs that need an answer or have unread messages, once each", async () => {
    jobs.list.mockResolvedValue([
      accepted({ id: "Jb1", status: "QUOTED", actions: ["APPROVE_QUOTE"], unreadMessages: 4 }),
      accepted({ id: "Jb2", unreadMessages: 1 }),
      accepted({ id: "Jb3" }),
    ]);
    await open();
    const tab = await screen.findByRole("button", { name: "Jobs, 2 need you" });
    expect(tab).toBeOnTheScreen();
    expect(screen.getByText("2")).toBeOnTheScreen();
  });

  it("is absent when nothing needs the customer", async () => {
    jobs.list.mockResolvedValue([accepted()]);
    await open();
    expect(await screen.findByRole("button", { name: "Jobs" })).toBeOnTheScreen();
  });
});

describe("the shared jobs list", () => {
  it("asks once for Home, the card and the badge together", async () => {
    jobs.list.mockResolvedValue([accepted()]);
    await open();
    await screen.findByTestId("pinned-job");
    expect(jobs.list).toHaveBeenCalledTimes(1);
  });

  it("loads the jobs staff posted too, since staff can book", async () => {
    await resetWork();
    jobs.list.mockResolvedValue([accepted()]);
    await signInHandyman("ADMIN");
    await open();
    await screen.findByTestId("pinned-job");
    expect(jobs.list).toHaveBeenCalledTimes(1);
  });

  it("makes no request for guests", async () => {
    await resetWork();
    await open();
    expect(jobs.list).not.toHaveBeenCalled();
  });
});
