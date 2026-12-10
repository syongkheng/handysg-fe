// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { adminApi, type AdminApplicationDetail } from "@/api/admin";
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
jest.mock("@/api/admin", () => ({ ...jest.requireActual("@/api/admin"), adminApi: { application: jest.fn(), suspend: jest.fn(), reinstate: jest.fn() } }));
const applications = handymanApi.applications as jest.Mock;
const work = handymanJobsApi as jest.Mocked<typeof handymanJobsApi>;
const admin = adminApi as jest.Mocked<typeof adminApi>;

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));
const confirm = async (name: string) => {
  await waitFor(() => expect(screen.getByRole("button", { name })).toBeEnabled(), { timeout: CONFIRM_ARM_MS * 4 });
  await press(name);
};

const DETAIL: AdminApplicationDetail = {
  id: "Ap12abCD",
  trade: "PLUMBER",
  licenceType: "PUB",
  licenceNo: "PUB-1",
  realName: "Samuel Tan",
  status: "APPROVED",
  createdAt: "2026-11-20T10:00:00+08:00",
  hasDocument: false,
  rejectReason: null,
  expiresOn: null,
  reviewedAt: "2026-11-21T10:00:00+08:00",
  applicant: { id: "Us000001", username: "sam", email: "s@example.com" },
  profileStatus: "APPROVED",
  suspended: false,
  suspendedAt: null,
  suspendReason: null,
  document: null,
};
const SUSPENDED = approval({ suspended: true, suspendReason: "Repeated no-shows." });

beforeEach(async () => {
  await resetWork();
});

describe("a suspended handyman", () => {
  beforeEach(async () => {
    await signInHandyman();
    applications.mockResolvedValue([SUSPENDED]);
  });

  it("has a suspended badge on Profile in place of the trade badges, and no Work tab", async () => {
    await renderRouter(appRoutes, { initialUrl: "/profile" });
    await fireEvent.press(await screen.findByRole("button", { name: "Handyman access suspended" }));
    expect(await screen.findByText("Reason from HandySG: “Repeated no-shows.”")).toBeOnTheScreen();
    expect(screen.getByText("Suspended")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Apply for another trade" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Work" })).toBeNull();
  });

  it("is told on the Work page, without asking for jobs", async () => {
    await renderRouter(appRoutes, { initialUrl: "/work" });
    expect(await screen.findByText("Your handyman access is suspended")).toBeOnTheScreen();
    expect(work.available).not.toHaveBeenCalled();
  });

  it("lists the jobs still held and those staff closed, with the reason", async () => {
    work.held.mockResolvedValue([
      { id: "Jb12abCD", trade: "PLUMBER", status: "IN_PROGRESS", statusChangedAt: "2026-11-22T10:00:00+08:00", reportOpen: false, staffClose: null },
      { id: "Jb99abCD", trade: "PLUMBER", status: "CANCELLED", statusChangedAt: "2026-11-22T10:00:00+08:00", reportOpen: true, staffClose: { reason: "Customer asked us to.", at: "2026-11-22T10:00:00+08:00" } },
    ]);
    await renderRouter(appRoutes, { initialUrl: "/handyman" });
    expect(await screen.findByRole("header", { name: "Still assigned to you" })).toBeOnTheScreen();
    expect(screen.getByText("Reason from HandySG: “Customer asked us to.”")).toBeOnTheScreen();
    expect(screen.getAllByRole("button", { name: "Report a problem" })).toHaveLength(1);
    expect(screen.getByText("Problem reported to HandySG")).toBeOnTheScreen();
  });

  it("doesn't offer a second report on a job's page", async () => {
    work.held.mockResolvedValue([{ id: "Jb12abCD", trade: "PLUMBER", status: "IN_PROGRESS", statusChangedAt: "2026-11-22T10:00:00+08:00", reportOpen: true, staffClose: null }]);
    await renderRouter(appRoutes, { initialUrl: "/work/Jb12abCD" });
    expect(await screen.findByText("Problem reported to HandySG")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Report a problem" })).toBeNull();
  });

  it("can still report a job", async () => {
    await renderRouter(appRoutes, { initialUrl: "/work/Jb12abCD" });
    await fireEvent.press(await screen.findByRole("button", { name: "Report a problem" }));
    expect(await screen.findByRole("header", { name: "What went wrong?" })).toBeOnTheScreen();
    expect(work.get).not.toHaveBeenCalled();
  });
});

describe("suspension found out while working", () => {
  it("asks about approval again when the server refuses, and says so", async () => {
    await signInHandyman();
    applications.mockResolvedValueOnce([approval()]).mockResolvedValue([SUSPENDED]);
    work.available.mockRejectedValue(new ApiError(403, "handyman_not_approved", "no"));
    await renderRouter(appRoutes, { initialUrl: "/work" });
    expect(await screen.findByText("Your handyman access is suspended")).toBeOnTheScreen();
  });
});

describe("an expired approval", () => {
  beforeEach(async () => {
    await signInHandyman();
    applications.mockResolvedValue([approval({ status: "EXPIRED", canReapply: true })]);
  });

  it("keeps Work for the jobs already held", async () => {
    work.list.mockResolvedValue([handymanJob()]);
    await renderRouter(appRoutes, { initialUrl: "/work" });
    expect(await screen.findByText("Your licence approval has expired")).toBeOnTheScreen();
    expect(await screen.findByRole("button", { name: /^Leaking pipe/ })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Work" })).toBeOnTheScreen();
    expect(work.available).not.toHaveBeenCalled();
  });

  it("explains a job whose trade has lapsed", async () => {
    work.get.mockResolvedValue(handymanJob({ approvalLapsed: true, actions: ["RELEASE"] }));
    await renderRouter(appRoutes, { initialUrl: "/work/Jb12abCD" });
    expect(await screen.findByText("Your approval for this trade has lapsed")).toBeOnTheScreen();
  });
});

describe("suspending (admin)", () => {
  beforeEach(async () => {
    await signInHandyman("ADMIN");
    admin.application.mockReset().mockResolvedValue(DETAIL);
    admin.suspend.mockReset();
    admin.reinstate.mockReset();
  });

  it("asks for a reason and a confirmation, and says what happened to the jobs", async () => {
    admin.suspend.mockResolvedValue({ userId: "Us000001", suspended: true, suspendedAt: "x", suspendReason: "y", releasedJobs: 2, startedJobs: 1 });
    await renderRouter(appRoutes, { initialUrl: "/admin/Ap12abCD" });
    await fireEvent.press(await screen.findByRole("button", { name: "Suspend handyman" }));
    admin.application.mockResolvedValue({ ...DETAIL, profileStatus: "SUSPENDED", suspended: true, suspendReason: "Repeated no-shows." });
    await fireEvent.changeText(screen.getByLabelText("Reason for suspension"), "Repeated no-shows.");
    await press("Suspend");
    expect(admin.suspend).not.toHaveBeenCalled();
    await confirm("Yes, suspend");
    expect(admin.suspend).toHaveBeenCalledWith("Us000001", "Repeated no-shows.", "access-1");
    expect(await screen.findByText("2 jobs went back to open. 1 job under way is still assigned: close from Jobs.")).toBeOnTheScreen();
    expect(await screen.findByRole("button", { name: "Reinstate handyman" })).toBeOnTheScreen();
  });

  it("reinstates after a confirmation", async () => {
    admin.application.mockResolvedValue({ ...DETAIL, profileStatus: "SUSPENDED", suspended: true });
    admin.reinstate.mockResolvedValue({ userId: "Us000001", suspended: false, suspendedAt: null, suspendReason: null, releasedJobs: 0, startedJobs: 0 });
    await renderRouter(appRoutes, { initialUrl: "/admin/Ap12abCD" });
    await fireEvent.press(await screen.findByRole("button", { name: "Reinstate handyman" }));
    await confirm("Yes, reinstate");
    expect(admin.reinstate).toHaveBeenCalledWith("Us000001", "access-1");
    expect(await screen.findByText("Handyman reinstated")).toBeOnTheScreen();
  });
});
