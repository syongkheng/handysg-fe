// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// Open jobs: how long each has waited, and the All / Urgent / Today filter.
import { fireEvent, screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { handymanJobsApi } from "@/api/handymanJobs";
import { sgDate } from "@/features/jobs/jobFormat";
import { availableJob } from "@/test/jobFixtures";
import { resetWork, signInHandyman } from "@/test/workSetup";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());
const work = handymanJobsApi as jest.Mocked<typeof handymanJobsApi>;

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
const chip = (name: string) => screen.getByRole("radio", { name });

beforeEach(async () => {
  await resetWork();
  await signInHandyman();
});

describe("open jobs", () => {
  it("say how long each has waited", async () => {
    work.available.mockResolvedValue({ approvedTrades: ["PLUMBER"], jobs: [availableJob({ openSince: minutesAgo(12) })] });
    await renderRouter(appRoutes, { initialUrl: "/work" });
    expect(await screen.findByText("Posted 12 min ago")).toBeOnTheScreen();
  });

  it("can be filtered to urgent ones, or today's, with an empty state for each", async () => {
    work.available.mockResolvedValue({
      approvedTrades: ["PLUMBER"],
      jobs: [
        availableJob({ id: "Jb000001", description: "Burst pipe.", urgency: "URGENT", scheduledDate: null, timeSlot: null }),
        availableJob({ id: "Jb000002", description: "Today job.", scheduledDate: sgDate(0) }),
        availableJob({ id: "Jb000003", description: "Later job.", scheduledDate: sgDate(5) }),
      ],
    });
    await renderRouter(appRoutes, { initialUrl: "/work" });
    expect(await screen.findByText("Burst pipe.")).toBeOnTheScreen();
    expect(chip("All").props.accessibilityState.checked).toBe(true);

    await fireEvent.press(chip("Urgent"));
    expect(screen.getByText("Burst pipe.")).toBeOnTheScreen();
    expect(screen.queryByText("Today job.")).toBeNull();

    await fireEvent.press(chip("Today"));
    expect(screen.getByText("Burst pipe.")).toBeOnTheScreen();
    expect(screen.getByText("Today job.")).toBeOnTheScreen();
    expect(screen.queryByText("Later job.")).toBeNull();

    await fireEvent.press(chip("All"));
    expect(screen.getByText("Later job.")).toBeOnTheScreen();
  });

  it("says so when a filter has nothing, and offers All", async () => {
    work.available.mockResolvedValue({ approvedTrades: ["PLUMBER"], jobs: [availableJob({ scheduledDate: sgDate(5) })] });
    await renderRouter(appRoutes, { initialUrl: "/work" });
    await fireEvent.press(await screen.findByRole("radio", { name: "Urgent" }));
    expect(screen.getByText("No urgent jobs right now")).toBeOnTheScreen();
    await fireEvent.press(chip("Today"));
    expect(screen.getByText("No jobs for today")).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "All" })).toBeOnTheScreen();
  });

  it("show no filter when there are no open jobs", async () => {
    work.available.mockResolvedValue({ approvedTrades: ["PLUMBER"], jobs: [] });
    await renderRouter(appRoutes, { initialUrl: "/work" });
    expect(await screen.findByText("No open jobs right now")).toBeOnTheScreen();
    expect(screen.queryByRole("radio", { name: "Urgent" })).toBeNull();
  });
});
