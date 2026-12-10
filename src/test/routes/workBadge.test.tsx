// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// The Work tab's count of open jobs: only for an approved handyman, and always in step with the list.
import { act, fireEvent, screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { ApiError } from "@/api/ApiError";
import { handymanApi } from "@/api/handyman";
import { handymanJobsApi } from "@/api/handymanJobs";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { AVAILABLE_COUNT_POLL_MS, refreshAvailableCount } from "@/features/work/useAvailableCount";
import { handymanJob } from "@/test/jobFixtures";
import { approval, resetWork, signInHandyman } from "@/test/workSetup";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());
const applications = handymanApi.applications as jest.Mock;
const work = handymanJobsApi as jest.Mocked<typeof handymanJobsApi>;

const advance = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
const open = async (url = "/") => {
  await renderRouter(appRoutes, { initialUrl: url });
  await advance(50);
};
const workTab = (name = "Work") => screen.queryByRole("button", { name });

afterEach(() => jest.useRealTimers());
beforeEach(async () => {
  await resetWork();
  await signInHandyman();
  jest.useFakeTimers();
});

describe("the Work tab's number", () => {
  it("shows how many open jobs there are, named for screen readers", async () => {
    work.availableCount.mockResolvedValue({ count: 3 });
    await open();
    expect(workTab("Work, 3 open jobs")).not.toBeNull();
    expect(screen.getByText("3")).toBeTruthy();
  });

  it("says one open job in the singular", async () => {
    work.availableCount.mockResolvedValue({ count: 1 });
    await open();
    expect(workTab("Work, 1 open job")).not.toBeNull();
  });

  it("shows 99+ above 99, and says more than 99", async () => {
    work.availableCount.mockResolvedValue({ count: 100 });
    await open();
    expect(workTab("Work, more than 99 open jobs")).not.toBeNull();
    expect(screen.getByText("99+")).toBeTruthy();
    work.availableCount.mockResolvedValue({ count: 99 });
    await advance(AVAILABLE_COUNT_POLL_MS);
    expect(workTab("Work, 99 open jobs")).not.toBeNull();
    expect(screen.getByText("99")).toBeTruthy();
  });

  it("is hidden at zero", async () => {
    work.availableCount.mockResolvedValue({ count: 0 });
    await open();
    expect(workTab("Work")).not.toBeNull();
    expect(screen.queryByText("0")).toBeNull();
  });

  it("keeps the last number when a refresh fails, and updates when it works again", async () => {
    work.availableCount.mockResolvedValue({ count: 3 });
    await open();
    work.availableCount.mockRejectedValue(new ApiError(0, "network_error", "Can't reach HandySG."));
    await advance(AVAILABLE_COUNT_POLL_MS);
    expect(workTab("Work, 3 open jobs")).not.toBeNull();
    work.availableCount.mockResolvedValue({ count: 5 });
    await advance(AVAILABLE_COUNT_POLL_MS);
    expect(workTab("Work, 5 open jobs")).not.toBeNull();
  });

  it("is asked about every so often, not on every second", async () => {
    work.availableCount.mockResolvedValue({ count: 3 });
    await open();
    const first = work.availableCount.mock.calls.length;
    await advance(AVAILABLE_COUNT_POLL_MS - 1000);
    expect(work.availableCount).toHaveBeenCalledTimes(first);
    await advance(1000);
    expect(work.availableCount).toHaveBeenCalledTimes(first + 1);
  });

  it("a refusal clears the number and has the access checked again", async () => {
    work.availableCount.mockResolvedValue({ count: 3 });
    await open();
    const checked = applications.mock.calls.length;
    work.availableCount.mockRejectedValue(new ApiError(403, "handyman_not_approved", "You can't take jobs right now."));
    applications.mockResolvedValue([approval({ suspended: true })]);
    await advance(AVAILABLE_COUNT_POLL_MS);
    expect(workTab("Work, 3 open jobs")).toBeNull();
    expect(applications.mock.calls.length).toBeGreaterThan(checked);
  });
});

describe("one access check for the tab bar", () => {
  it("fetches the applications once when the tabs open", async () => {
    work.availableCount.mockResolvedValue({ count: 2 });
    await open();
    expect(applications).toHaveBeenCalledTimes(1);
    expect(workTab("Work, 2 open jobs")).not.toBeNull();
  });
});

describe("a change while a poll is in flight", () => {
  it("asks once more when it lands, so the number isn't from before the change", async () => {
    work.availableCount.mockResolvedValue({ count: 1 });
    await open("/work");
    let release: (v: { count: number }) => void = () => {};
    work.availableCount.mockImplementationOnce(() => new Promise((r) => (release = r)));
    work.availableCount.mockResolvedValue({ count: 7 });
    const before = work.availableCount.mock.calls.length;
    await advance(AVAILABLE_COUNT_POLL_MS); // the poll starts and hangs
    expect(work.availableCount).toHaveBeenCalledTimes(before + 1);
    await act(async () => refreshAvailableCount()); // the list changed meanwhile: dropped before, queued now
    expect(work.availableCount).toHaveBeenCalledTimes(before + 1);
    await act(async () => release({ count: 1 })); // the old answer lands, then the queued ask runs
    await advance(50);
    expect(work.availableCount).toHaveBeenCalledTimes(before + 2);
    expect(workTab("Work, 7 open jobs")).not.toBeNull();
  });
});

describe("who gets the number", () => {
  it("an account shut behind the date of birth makes no request", async () => {
    const { authApi } = jest.requireMock("@/api/auth");
    const { tokens } = jest.requireActual("@/test/authApiMock");
    authApi.refresh.mockResolvedValue(tokens({ user: { ...tokens().user, ageStatus: "DOB_REQUIRED" } }));
    await open();
    await advance(AVAILABLE_COUNT_POLL_MS * 2);
    expect(work.availableCount).not.toHaveBeenCalled();
  });

  it("a handyman whose approval has lapsed keeps the tab but has no number and no request", async () => {
    applications.mockResolvedValue([approval({ status: "EXPIRED" })]);
    await open();
    expect(workTab("Work")).not.toBeNull();
    await advance(AVAILABLE_COUNT_POLL_MS * 2);
    expect(work.availableCount).not.toHaveBeenCalled();
  });

  it("a customer who never applied makes no request", async () => {
    applications.mockResolvedValue([]);
    await open();
    await advance(AVAILABLE_COUNT_POLL_MS * 2);
    expect(work.availableCount).not.toHaveBeenCalled();
  });

  it("staff make no request", async () => {
    await resetWork();
    await signInHandyman("ADMIN");
    jest.useFakeTimers();
    await open();
    await advance(AVAILABLE_COUNT_POLL_MS * 2);
    expect(work.availableCount).not.toHaveBeenCalled();
  });
});

describe("number and list agree", () => {
  it("asks again once the list has loaded", async () => {
    work.availableCount.mockResolvedValueOnce({ count: 0 });
    work.availableCount.mockResolvedValue({ count: 1 });
    await open("/work");
    expect(workTab("Work, 1 open job")).not.toBeNull();
  });

  it("asks again when the handyman accepts a job", async () => {
    work.availableCount.mockResolvedValue({ count: 1 });
    work.get.mockResolvedValue(handymanJob({ status: "OPEN", acceptedAt: null, customer: null, address: null, actions: ["ACCEPT", "PASS"] }));
    work.accept.mockResolvedValue(handymanJob());
    await open("/work");
    await fireEvent.press(screen.getByRole("button", { name: /^Leaking pipe/ }));
    await advance(50);
    await screen.findByRole("button", { name: "Accept job" });
    const before = work.availableCount.mock.calls.length;
    await fireEvent.press(screen.getByRole("button", { name: "Accept job" }));
    await advance(CONFIRM_ARM_MS + 100);
    await fireEvent.press(screen.getByRole("button", { name: "Yes, accept" }));
    await advance(50);
    expect(work.accept).toHaveBeenCalled();
    expect(work.availableCount.mock.calls.length).toBeGreaterThan(before);
  });
});
