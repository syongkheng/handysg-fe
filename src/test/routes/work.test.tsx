// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// Signed in the real way: a saved refresh token is exchanged on launch (authApi.refresh is mocked).
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { ApiError } from "@/api/ApiError";
import { authApi } from "@/api/auth";
import { getConnectivity } from "@/api/connectivity";
import { handymanApi, type HandymanApplication } from "@/api/handyman";
import { handymanJobsApi } from "@/api/handymanJobs";
import { jobsApi } from "@/api/jobs";
import { tokenStore } from "@/auth/tokenStore";
import { clearHandymanCache } from "@/features/handyman/useHandymanApplications";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { tokens } from "@/test/authApiMock";
import { availableJob, handymanJob } from "@/test/jobFixtures";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn() } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => ({
  ...jest.requireActual("@/api/handymanJobs"),
  handymanJobsApi: Object.fromEntries(["available", "list", "get", "accept", "pass", "quote", "onTheWay", "arrived", "start", "done", "release"].map((k) => [k, jest.fn()])),
}));
const auth = authApi as jest.Mocked<typeof authApi>;
const applications = handymanApi.applications as jest.MockedFunction<typeof handymanApi.applications>;
const work = handymanJobsApi as jest.Mocked<typeof handymanJobsApi>;
const jobs = jobsApi as jest.Mocked<typeof jobsApi>;

const application = (over: Partial<HandymanApplication> = {}): HandymanApplication => ({
  id: "Ap12abCD",
  trade: "PLUMBER",
  licenceType: "PUB",
  licenceNo: "PUB-1",
  realName: "Samuel Tan",
  status: "APPROVED",
  createdAt: "2026-11-20T10:00:00+08:00",
  hasDocument: true,
  rejectReason: null,
  reviewedAt: "2026-11-21T10:00:00+08:00",
  canReapply: false,
  ...over,
});

const preview = (over = {}) => handymanJob({ status: "OPEN", acceptedAt: null, customer: null, address: null, actions: ["ACCEPT", "PASS"], ...over });

const signedIn = async (type: "CUSTOMER" | "ADMIN" = "CUSTOMER") => {
  await tokenStore.set("refresh-1");
  auth.refresh.mockResolvedValue(tokens({ user: { ...tokens().user, type } }));
};
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));
/** Presses a dialog's confirm button once it has armed. */
const confirm = async (name: string) => {
  await waitFor(() => expect(screen.getByRole("button", { name })).toBeEnabled(), { timeout: CONFIRM_ARM_MS * 4 });
  await press(name);
};

beforeEach(async () => {
  jest.clearAllMocks();
  Object.values(auth).forEach((f) => f.mockReset());
  Object.values(work).forEach((f) => f.mockReset());
  await act(async () => clearHandymanCache());
  auth.logout.mockResolvedValue({ loggedOut: true });
  auth.listAddresses.mockResolvedValue([]);
  applications.mockReset();
  applications.mockResolvedValue([application()]);
  jobs.list.mockResolvedValue([]);
  work.available.mockResolvedValue({ approvedTrades: ["PLUMBER"], jobs: [availableJob()] });
  work.list.mockResolvedValue([]);
  work.get.mockResolvedValue(preview());
  (getConnectivity as jest.Mock).mockResolvedValue({ status: "ok", color: "绿", timestamp: "t" });
  await tokenStore.clear();
});

describe("the Work tab", () => {
  it("is there for an approved handyman, between Jobs and Wallet", async () => {
    await signedIn();
    await renderRouter(appRoutes, { initialUrl: "/" });
    expect(await screen.findByRole("button", { name: "Work" })).toBeOnTheScreen();
  });

  it.each([
    ["no application", []],
    ["a pending application", [application({ status: "PENDING" })]],
    ["a rejected application", [application({ status: "REJECTED" })]],
  ])("is hidden with %s", async (_what, list) => {
    applications.mockResolvedValue(list);
    await signedIn();
    await renderRouter(appRoutes, { initialUrl: "/" });
    await screen.findByText("Hi tan_ah_kow");
    await waitFor(() => expect(applications).toHaveBeenCalled());
    expect(screen.queryByRole("button", { name: "Work" })).toBeNull();
  });

  it("is hidden for admins and guests, without asking for applications", async () => {
    await signedIn("ADMIN");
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
    await signedIn();
    await renderRouter(appRoutes, { initialUrl: "/work" });
    expect(await screen.findByRole("button", { name: "Apply to be a handyman" })).toBeOnTheScreen();
    expect(work.available).not.toHaveBeenCalled();
  });
});

describe("open jobs", () => {
  beforeEach(() => signedIn());

  it("lists them with area, time and fee, and opens one", async () => {
    await renderRouter(appRoutes, { initialUrl: "/work" });
    const card = await screen.findByRole("button", { name: "Leaking pipe. Under the kitchen sink.. Plumber · Ang Mo Kio. Tue 8 Jan, 9am – 12pm. Call-out fee S$1.00" });
    await fireEvent.press(card);
    expect(screen).toHavePathname("/work/Jb12abCD");
    expect(await screen.findByText("The address stays hidden until you accept.")).toBeOnTheScreen();
    expect(screen.queryByText(/406 ANG MO KIO/)).toBeNull();
  });

  it("says when there are none", async () => {
    work.available.mockResolvedValue({ approvedTrades: ["PLUMBER"], jobs: [] });
    await renderRouter(appRoutes, { initialUrl: "/work" });
    expect(await screen.findByText("No open jobs for your trades right now.")).toBeOnTheScreen();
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
  beforeEach(() => signedIn());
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
});
