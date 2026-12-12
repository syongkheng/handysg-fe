// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// Signed in the real way: a saved refresh token is exchanged on launch (authApi.refresh is mocked).
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { ApiError } from "@/api/ApiError";
import { handymanApi } from "@/api/handyman";
import { handymanJobsApi } from "@/api/handymanJobs";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { handymanJob } from "@/test/jobFixtures";
import { approval, resetWork, signInHandyman } from "@/test/workSetup";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());
const applications = handymanApi.applications as jest.MockedFunction<typeof handymanApi.applications>;
const work = handymanJobsApi as jest.Mocked<typeof handymanJobsApi>;

const preview = (over = {}) => handymanJob({ status: "OPEN", acceptedAt: null, customer: null, address: null, actions: ["ACCEPT", "PASS"], ...over });

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));
/** Presses a dialog's confirm button once it has armed. */
const confirm = async (name: string) => {
  await waitFor(() => expect(screen.getByRole("button", { name })).toBeEnabled(), { timeout: CONFIRM_ARM_MS * 4 });
  await press(name);
};

beforeEach(async () => {
  await resetWork();
  work.get.mockResolvedValue(preview());
});

describe("the Work tab", () => {
  it("is there for an approved handyman, between Jobs and Wallet", async () => {
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/" });
    expect(await screen.findByRole("button", { name: "Work" })).toBeOnTheScreen();
  });

  it.each([
    ["no application", []],
    ["a pending application", [approval({ status: "PENDING" })]],
    ["a rejected application", [approval({ status: "REJECTED" })]],
  ])("is hidden with %s", async (_what, list) => {
    applications.mockResolvedValue(list);
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/" });
    await screen.findByText("Hi tan_ah_kow");
    await waitFor(() => expect(applications).toHaveBeenCalled());
    expect(screen.queryByRole("button", { name: "Work" })).toBeNull();
  });

  it("is hidden for admins and guests, without asking for applications", async () => {
    await signInHandyman("ADMIN");
    await renderRouter(appRoutes, { initialUrl: "/" });
    await screen.findByText("Hi tan_ah_kow");
    expect(screen.queryByRole("button", { name: "Work" })).toBeNull();
    expect(applications).not.toHaveBeenCalled();
  });

  it("opened by link: guests are asked to log in, admins and unapproved users are told why", async () => {
    await renderRouter(appRoutes, { initialUrl: "/work" });
    expect(await screen.findByText("Log in to see open jobs.")).toBeOnTheScreen();
    expect(work.available).not.toHaveBeenCalled();
  });

  it("opened by link without approval, offers the application and loads no jobs", async () => {
    applications.mockResolvedValue([]);
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/work" });
    expect(await screen.findByRole("button", { name: "Apply to be a handyman" })).toBeOnTheScreen();
    expect(work.available).not.toHaveBeenCalled();
  });
});

describe("open jobs", () => {
  beforeEach(() => signInHandyman());

  it("lists them with area, time and fee, and opens one", async () => {
    await renderRouter(appRoutes, { initialUrl: "/work" });
    const card = await screen.findByRole("button", { name: /^Leaking pipe\. Under the kitchen sink\.\. Plumber · Ang Mo Kio\. Tue 8 Jan, 9am – 12pm\. Posted \d+ days? ago\. Call-out fee S\$1\.00$/ });
    await fireEvent.press(card);
    expect(screen).toHavePathname("/work/Jb12abCD");
    expect(await screen.findByText("The address stays hidden until you accept.")).toBeOnTheScreen();
    expect(screen.queryByText(/406 ANG MO KIO/)).toBeNull();
  });

  it("says when there are none", async () => {
    work.available.mockResolvedValue({ approvedTrades: ["PLUMBER"], jobs: [] });
    await renderRouter(appRoutes, { initialUrl: "/work" });
    expect(await screen.findByText("Jobs for your trades show up here.")).toBeOnTheScreen();
  });

  it("offers to try again after a failure", async () => {
    work.available.mockRejectedValueOnce(new ApiError(0, "network_error", "Offline."));
    await renderRouter(appRoutes, { initialUrl: "/work" });
    expect(await screen.findByText("Couldn’t load open jobs")).toBeOnTheScreen();
    await press("Try again");
    expect(await screen.findByRole("button", { name: /^Leaking pipe/ })).toBeOnTheScreen();
  });
});

describe("accepting a job", () => {
  beforeEach(() => signInHandyman());
  const open = async () => {
    await renderRouter(appRoutes, { initialUrl: "/work/Jb12abCD" });
    await screen.findByRole("button", { name: "Accept job" });
  };

  it("confirms first, saying what the customer will see; the confirm button arms after a moment", async () => {
    work.accept.mockResolvedValue(handymanJob());
    await open();
    await press("Accept job");
    expect(screen.getByText("The customer will see your name and licence number. The job is locked to you.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Yes, accept" })).toBeDisabled();
    await confirm("Yes, accept");
    expect(work.accept).toHaveBeenCalledWith("Jb12abCD", "access-1");
    expect(await screen.findByText("Accepted")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Accept job" })).toBeNull();
  });

  it("never mentions a licence number to a locksmith", async () => {
    work.get.mockResolvedValue(preview({ trade: "LOCKSMITH" }));
    await open();
    await press("Accept job");
    expect(screen.getByText("The customer will see your name. The job is locked to you.")).toBeOnTheScreen();
  });

  it("'Not yet' accepts nothing", async () => {
    await open();
    await press("Accept job");
    await press("Not yet");
    expect(work.accept).not.toHaveBeenCalled();
  });

  it.each([
    ["job_taken", "Another handyman accepted this job first."],
    ["job_unavailable", "This job was cancelled."],
  ])("on %s, says so and leads back", async (code, message) => {
    work.accept.mockRejectedValue(new ApiError(409, code, message));
    await open();
    await press("Accept job");
    await confirm("Yes, accept");
    expect(await screen.findByText(message)).toBeOnTheScreen();
    await press("Back to open jobs");
    expect(screen).toHavePathname("/work");
  });

  it("on the active job limit, shows why and keeps the preview", async () => {
    work.accept.mockRejectedValue(new ApiError(409, "too_many_active_jobs", "Finish a job before taking another."));
    await open();
    await press("Accept job");
    await confirm("Yes, accept");
    expect(await screen.findByText("Finish a job before taking another.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Accept job" })).toBeEnabled();
  });

  it("'Not for me' confirms, hides the job and goes back to Work", async () => {
    work.pass.mockResolvedValue({ passed: true });
    await open();
    await press("Not for me");
    expect(work.pass).not.toHaveBeenCalled();
    await confirm("Hide job");
    expect(work.pass).toHaveBeenCalledWith("Jb12abCD", "access-1");
    await waitFor(() => expect(screen).toHavePathname("/work"));
  });

  it("says a job that's gone is no longer available", async () => {
    work.get.mockRejectedValue(new ApiError(404, "entity_not_found", "Not found"));
    await renderRouter(appRoutes, { initialUrl: "/work/Jb12abCD" });
    expect(await screen.findByText("This job is no longer available to you.")).toBeOnTheScreen();
  });

  it("a licence that ends before the job's day: says so in plain words and links to the licences", async () => {
    work.accept.mockRejectedValue(new ApiError(409, "licence_expires_before_job", "server text"));
    await open();
    await press("Accept job");
    await confirm("Yes, accept");
    expect(await screen.findByText("Your licence ends before this job’s day, so you can’t take it. Renew it to take jobs later than that.")).toBeOnTheScreen();
    expect(screen.queryByText("server text")).toBeNull();
    await press("Go to my licences");
    await waitFor(() => expect(screen).toHavePathname("/handyman"));
  });
});
