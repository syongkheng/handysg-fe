// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// Rating the other side of a completed job, from either side's job page.
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { ApiError } from "@/api/ApiError";
import { handymanJobsApi } from "@/api/handymanJobs";
import { jobsApi } from "@/api/jobs";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { customerJob, handyman, handymanJob } from "@/test/jobFixtures";
import { resetWork, signInHandyman } from "@/test/workSetup";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn(), rate: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());
const jobs = jobsApi as jest.Mocked<typeof jobsApi>;
const work = handymanJobsApi as jest.Mocked<typeof handymanJobsApi>;

const press = (name: string) => fireEvent.press(screen.getByRole("button", { name }));
const confirm = async (name: string) => {
  await waitFor(() => expect(screen.getByRole("button", { name })).toBeEnabled(), { timeout: CONFIRM_ARM_MS * 4 });
  await press(name);
};
const star = (name: string) => screen.getByRole("radio", { name });

const done = (over = {}) => customerJob({ status: "COMPLETED", actions: ["RATE"], ...over });
const open = async (url: string) => {
  await renderRouter(appRoutes, { initialUrl: url });
  await screen.findByRole("header", { name: "Plumber job" });
};

beforeEach(async () => {
  await resetWork();
  await signInHandyman();
});

describe("the customer rates their handyman", () => {
  it("sends the chosen stars only after a confirmation", async () => {
    jobs.get.mockResolvedValue(done());
    jobs.rate.mockResolvedValue(done({ actions: [], myRating: 4 }));
    await open("/job/Jb12abCD");
    for (const n of ["1 star", "2 stars", "3 stars", "4 stars", "5 stars"]) expect(star(n)).not.toBeChecked();
    expect(screen.queryByRole("button", { name: /^Send/ })).toBeNull();
    await fireEvent.press(star("4 stars"));
    await press("Send 4 stars");
    expect(screen.getByText("Once sent, your rating can’t be changed or removed.")).toBeOnTheScreen();
    expect(jobs.rate).not.toHaveBeenCalled();
    await confirm("Yes, send it");
    expect(jobs.rate).toHaveBeenCalledWith("Jb12abCD", 4, "access-1");
    expect(await screen.findByLabelText("You gave your plumber 4 stars out of 5")).toBeOnTheScreen();
    expect(screen.queryByRole("radio", { name: "4 stars" })).toBeNull();
  });

  it("says why when the other account has gone, after the job reloads", async () => {
    jobs.get.mockResolvedValueOnce(done()).mockResolvedValue(done({ actions: [] }));
    jobs.rate.mockRejectedValue(new ApiError(409, "rating_closed", "x"));
    await open("/job/Jb12abCD");
    await fireEvent.press(star("5 stars"));
    await press("Send 5 stars");
    await confirm("Yes, send it");
    expect(await screen.findByText("This job can’t be rated any more, as the other account is gone.")).toBeOnTheScreen();
    expect(screen.queryByRole("radio", { name: "5 stars" })).toBeNull();
  });

  it.each([
    [{ average: 4.8, count: 12 }, "Plumber rated 4.8 out of 5, from 12 ratings", "4.8 · 12 ratings"],
    [{ average: null, count: 0 }, "Plumber: no ratings yet", "No ratings yet"],
  ])("shows the handyman’s rating on their card (%o)", async (rating, spoken, words) => {
    jobs.get.mockResolvedValue(customerJob({ status: "ACCEPTED", handyman: handyman({ rating }) }));
    await open("/job/Jb12abCD");
    expect(screen.getByLabelText(spoken)).toBeOnTheScreen();
    expect(screen.getByText(words)).toBeOnTheScreen();
    expect(screen.queryByRole("radio", { name: "5 stars" })).toBeNull();
  });
});

describe("the handyman rates the customer", () => {
  it("sees the customer’s rating while the job is theirs", async () => {
    work.get.mockResolvedValue(handymanJob({ customer: { username: "tan_ah_kow", rating: { average: 5, count: 1 } } }));
    await open("/work/Jb12abCD");
    expect(screen.getByLabelText("Customer rated 5.0 out of 5, from 1 rating")).toBeOnTheScreen();
  });

  it("rates a completed job", async () => {
    const finished = handymanJob({ status: "COMPLETED", actions: ["RATE"], customer: null, address: null, canMessage: false });
    work.get.mockResolvedValue(finished);
    work.rate.mockResolvedValue({ ...finished, actions: [], myRating: 1 });
    await open("/work/Jb12abCD");
    await fireEvent.press(star("1 star"));
    await press("Send 1 star");
    await confirm("Yes, send it");
    expect(work.rate).toHaveBeenCalledWith("Jb12abCD", 1, "access-1");
    expect(await screen.findByLabelText("You gave the customer 1 star out of 5")).toBeOnTheScreen();
  });
});
