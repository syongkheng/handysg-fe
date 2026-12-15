// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// Job screens keep themselves up to date while open, and never undo what's being typed.
import { act, fireEvent, screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { ApiError } from "@/api/ApiError";
import { authApi } from "@/api/auth";
import { handymanJobsApi } from "@/api/handymanJobs";
import { jobsApi } from "@/api/jobs";
import { JOB_POLL_MS, LIST_POLL_MS } from "@/features/jobs/useLiveData";
import { customerJob, handymanJob, quote } from "@/test/jobFixtures";
import { resetWork, signInHandyman } from "@/test/workSetup";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());
const jobs = jobsApi as jest.Mocked<typeof jobsApi>;
const work = handymanJobsApi as jest.Mocked<typeof handymanJobsApi>;
const auth = authApi as jest.Mocked<typeof authApi>;

beforeEach(async () => {
  await resetWork();
  await signInHandyman();
  jobs.get.mockReset();
  jobs.options.mockResolvedValue({ callOutFeeCents: 100, currency: "SGD", timeSlots: [], dates: [], descriptionMin: 10, descriptionMax: 1000, maxPhotos: 3, photoMaxBytes: 10485760, urgentExpiryHours: 24, sameDayLeadMinutes: 60 });
  auth.listAddresses.mockResolvedValue([]);
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

const advance = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
const open = async (url: string) => {
  await renderRouter(appRoutes, { initialUrl: url });
  await advance(50);
};

describe("the customer's job page", () => {
  it("picks up changes every few seconds", async () => {
    jobs.get.mockResolvedValue(customerJob());
    await open("/job/Jb12abCD");
    expect(screen.getByText("Finding a plumber")).toBeOnTheScreen();
    jobs.get.mockResolvedValue(customerJob({ status: "ACCEPTED" }));
    await advance(JOB_POLL_MS);
    expect(screen.getByText("Accepted · current")).toBeOnTheScreen();
  });

  it("stops once the job is over", async () => {
    jobs.get.mockResolvedValue(customerJob({ status: "COMPLETED" }));
    await open("/job/Jb12abCD");
    await advance(JOB_POLL_MS * 5);
    expect(jobs.get).toHaveBeenCalledTimes(1);
  });

  it("keeps the last answer when a refresh fails, and says so quietly", async () => {
    jobs.get.mockResolvedValue(customerJob());
    await open("/job/Jb12abCD");
    jobs.get.mockRejectedValue(new ApiError(0, "network_error", "Offline."));
    await advance(JOB_POLL_MS);
    expect(screen.getByText("Finding a plumber")).toBeOnTheScreen();
    expect(screen.getByText("Couldn’t refresh. Showing what we last loaded.")).toBeOnTheScreen();
    jobs.get.mockResolvedValue(customerJob());
    await advance(JOB_POLL_MS);
    expect(screen.queryByText("Couldn’t refresh. Showing what we last loaded.")).toBeNull();
  });

  it("leaves what's being edited alone", async () => {
    jobs.get.mockResolvedValue(customerJob());
    await open("/job/Jb12abCD");
    await fireEvent.press(screen.getByRole("button", { name: "Edit the problem" }));
    await fireEvent.changeText(screen.getByLabelText("Describe the problem"), "Half a new sent");
    await advance(JOB_POLL_MS);
    expect(screen.getByLabelText("Describe the problem").props.value).toBe("Half a new sent");
  });

  it("closes the editor with a notice if someone accepts meanwhile", async () => {
    jobs.get.mockResolvedValue(customerJob());
    await open("/job/Jb12abCD");
    await fireEvent.press(screen.getByRole("button", { name: "Edit the problem" }));
    jobs.get.mockResolvedValue(customerJob({ status: "ACCEPTED" }));
    await advance(JOB_POLL_MS);
    expect(screen.queryByLabelText("Describe the problem")).toBeNull();
    expect(screen.getByText("Editing is closed because this job can’t be changed now.")).toBeOnTheScreen();
  });

  it.each([
    ["is accepted", customerJob(), customerJob({ status: "ACCEPTED", actions: ["CANCEL"] })],
    ["reopens", customerJob({ status: "ACCEPTED", actions: ["CANCEL"] }), customerJob()],
  ])("drops a half-made cancellation when the job %s", async (_what, before, after) => {
    jobs.get.mockResolvedValue(before);
    await open("/job/Jb12abCD");
    await fireEvent.press(screen.getByRole("button", { name: "Cancel job" }));
    expect(screen.getAllByRole("button", { name: "Keep job" })).not.toHaveLength(0);
    jobs.get.mockResolvedValue(after);
    await advance(JOB_POLL_MS);
    expect(screen.queryByRole("button", { name: "Keep job" })).toBeNull();
    expect(screen.queryByText("Cancel this job?")).toBeNull();
    expect(screen.getByRole("button", { name: "Cancel job" })).toBeOnTheScreen();
  });

  it("makes no request while another page is on top", async () => {
    jobs.get.mockResolvedValue(customerJob({ status: "QUOTED", quote: quote() }));
    await open("/job/Jb12abCD");
    const { router } = jest.requireActual("expo-router");
    await act(async () => router.push("/language"));
    await advance(50);
    const calls = jobs.get.mock.calls.length;
    await advance(JOB_POLL_MS * 3);
    expect(jobs.get).toHaveBeenCalledTimes(calls);
  });
});

describe("the handyman's pages", () => {
  it("never overwrites a half-typed quote", async () => {
    work.get.mockResolvedValue(handymanJob({ actions: ["SEND_QUOTE"] }));
    await open("/work/Jb12abCD");
    await fireEvent.press(screen.getByRole("button", { name: "Send quote" }));
    await fireEvent.changeText(screen.getByLabelText("Labour (S$)"), "8");
    await advance(JOB_POLL_MS * 2);
    expect(work.get.mock.calls.length).toBeGreaterThan(1);
    expect(screen.getByLabelText("Labour (S$)").props.value).toBe("8");
  });

  it("says when an open job being looked at is taken", async () => {
    work.get.mockResolvedValue(handymanJob({ status: "OPEN", address: null, customer: null, actions: ["ACCEPT"] }));
    await open("/work/Jb12abCD");
    work.get.mockRejectedValue(new ApiError(404, "entity_not_found", "Not found"));
    await advance(JOB_POLL_MS);
    expect(screen.getByText("This job is no longer available to you.")).toBeOnTheScreen();
  });

  it("refreshes the open jobs", async () => {
    await open("/work");
    work.available.mockResolvedValue({ approvedTrades: ["PLUMBER"], jobs: [] });
    await advance(JOB_POLL_MS);
    expect(screen.getByText("Jobs for your trades show up here.")).toBeOnTheScreen();
  });
});

describe("the customer's lists", () => {
  it.each(["/", "/jobs"])("%s refreshes less often, and only while something is unfinished", async (url) => {
    jobs.list.mockResolvedValue([customerJob()]);
    await open(url);
    const first = jobs.list.mock.calls.length;
    await advance(JOB_POLL_MS);
    expect(jobs.list).toHaveBeenCalledTimes(first);
    jobs.list.mockResolvedValue([customerJob({ status: "COMPLETED" })]);
    await advance(LIST_POLL_MS - JOB_POLL_MS);
    expect(jobs.list).toHaveBeenCalledTimes(first + 1);
    await advance(LIST_POLL_MS * 3);
    expect(jobs.list).toHaveBeenCalledTimes(first + 1);
  });
});
