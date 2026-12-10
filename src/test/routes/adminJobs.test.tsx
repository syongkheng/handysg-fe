// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { adminApi } from "@/api/admin";
import { adminJobsApi, type AdminJob, type AdminJobDetail, type AdminReportDetail } from "@/api/adminJobs";
import { ApiError } from "@/api/ApiError";
import { jobsApi } from "@/api/jobs";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { customerJob } from "@/test/jobFixtures";
import { resetWork, signInHandyman } from "@/test/workSetup";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());
jest.mock("@/api/admin", () => ({ ...jest.requireActual("@/api/admin"), adminApi: { applications: jest.fn() } }));
jest.mock("@/api/adminJobs", () => ({
  ...jest.requireActual("@/api/adminJobs"),
  adminJobsApi: { jobs: jest.fn(), job: jest.fn(), close: jest.fn(), verify: jest.fn(), reports: jest.fn(), report: jest.fn(), resolve: jest.fn() },
}));
const api = adminJobsApi as jest.Mocked<typeof adminJobsApi>;

const AT = "2026-11-22T11:48:00+08:00";
const row: AdminJob = {
  id: "Jb12abCD",
  trade: "PLUMBER",
  urgency: "SCHEDULED",
  status: "DONE",
  visitStatus: "ARRIVED",
  createdAt: AT,
  statusChangedAt: AT,
  customer: { id: "Cu000001", username: "tan_ah_kow" },
  handyman: { id: "Hm000001", username: "sam", suspended: false },
  openReports: 1,
  verifiedAt: null,
};
const detail = (over: Partial<AdminJobDetail> = {}): AdminJobDetail => ({
  ...row,
  description: "Leaking pipe.",
  area: "Ang Mo Kio",
  scheduledDate: "2030-01-08",
  timeSlot: "MORNING",
  callOutFeeCents: 100,
  cancellation: null,
  quotes: [],
  events: [{ type: "DONE", by: "HANDYMAN", reasonCode: null, note: null, at: AT }],
  reports: [{ id: "Rp000001", status: "OPEN", category: "PRICE", createdAt: AT, reporterRole: "HANDYMAN" }],
  actions: ["CLOSE"],
  ...over,
});
const report = (over: Partial<AdminReportDetail> = {}): AdminReportDetail => ({
  id: "Rp000001",
  jobId: "Jb12abCD",
  trade: "PLUMBER",
  category: "PRICE",
  status: "OPEN",
  createdAt: AT,
  reporter: { id: "Cu000001", username: "tan_ah_kow" },
  reporterRole: "CUSTOMER",
  resolvedAt: null,
  details: "Asked for more than the quote.",
  other: null,
  resolutionNote: null,
  ...over,
});

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));
const confirm = async (name: string) => {
  await waitFor(() => expect(screen.getByRole("button", { name })).toBeEnabled(), { timeout: CONFIRM_ARM_MS * 4 });
  await press(name);
};

beforeEach(async () => {
  await resetWork();
  await signInHandyman("ADMIN");
  Object.values(api).forEach((f) => f.mockReset());
  (adminApi.applications as jest.Mock).mockReset().mockResolvedValue([]);
  api.jobs.mockResolvedValue([row]);
  api.job.mockResolvedValue(detail());
  api.reports.mockResolvedValue([report()]);
  api.report.mockResolvedValue(report());
});

describe("Admin jobs and reports", () => {
  it("loads only the section being looked at, and never polls", async () => {
    await renderRouter(appRoutes, { initialUrl: "/admin" });
    await screen.findByRole("radio", { name: "Jobs" });
    expect(api.jobs).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole("radio", { name: "Jobs" }));
    expect(await screen.findByRole("button", { name: /^Plumber job.*Awaiting customer.*1 open report/ })).toBeOnTheScreen();
    expect(api.jobs).toHaveBeenCalledWith(undefined, "access-1", expect.anything());
    await act(async () => {
      await jest.advanceTimersByTimeAsync(120_000);
    });
    expect(api.jobs).toHaveBeenCalledTimes(1);
    expect(api.reports).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole("radio", { name: "Done" }));
    await waitFor(() => expect(api.jobs).toHaveBeenLastCalledWith("DONE", "access-1", expect.anything()));
  });

  it("closes a job: an outcome (nothing preselected), a reason, then a confirmation", async () => {
    api.close.mockResolvedValue(detail({ status: "CANCELLED", actions: [] }));
    await renderRouter(appRoutes, { initialUrl: "/admin/job/Jb12abCD" });
    await screen.findByRole("header", { name: "Close this job" });
    expect(screen.queryByRole("radio", { checked: true })).toBeNull();
    expect(screen.queryByLabelText("Reason")).toBeNull();
    await fireEvent.press(screen.getByRole("radio", { name: /^Close as cancelled/ }));
    await fireEvent.changeText(screen.getByLabelText("Reason"), "Nobody has replied for a week.");
    await press("Close as cancelled");
    expect(api.close).not.toHaveBeenCalled();
    await confirm("Yes, close it");
    expect(api.close).toHaveBeenCalledWith("Jb12abCD", "CANCELLED", "Nobody has replied for a week.", "access-1");
    expect(await screen.findByText("Cancelled")).toBeOnTheScreen();
    expect(screen.queryByRole("header", { name: "Close this job" })).toBeNull();
  });

  it("marks a completed job as checked after a confirmation", async () => {
    api.job.mockResolvedValue(detail({ status: "COMPLETED", actions: ["VERIFY"], reports: [] }));
    api.verify.mockResolvedValue(detail({ status: "COMPLETED", verifiedAt: AT, actions: [], reports: [] }));
    await renderRouter(appRoutes, { initialUrl: "/admin/job/Jb12abCD" });
    await fireEvent.press(await screen.findByRole("button", { name: "Mark as checked" }));
    await confirm("Yes, mark it checked");
    expect(await screen.findByText("Checked, no issues")).toBeOnTheScreen();
  });

  it("reloads when the job moved on", async () => {
    api.job.mockResolvedValue(detail({ status: "COMPLETED", actions: ["VERIFY"] }));
    api.verify.mockRejectedValue(new ApiError(409, "job_state_changed", "This job has changed."));
    await renderRouter(appRoutes, { initialUrl: "/admin/job/Jb12abCD" });
    await fireEvent.press(await screen.findByRole("button", { name: "Mark as checked" }));
    await confirm("Yes, mark it checked");
    await waitFor(() => expect(api.job).toHaveBeenCalledTimes(2));
  });

  it("resolves a report with a note", async () => {
    api.resolve.mockResolvedValue(report({ status: "RESOLVED", resolutionNote: "Spoke to both of them.", resolvedAt: AT }));
    await renderRouter(appRoutes, { initialUrl: "/admin/report/Rp000001" });
    await fireEvent.changeText(await screen.findByLabelText("Resolution note"), "Spoke to both of them.");
    await press("Mark as resolved");
    await confirm("Yes, resolve it");
    expect(api.resolve).toHaveBeenCalledWith("Rp000001", "Spoke to both of them.", "access-1");
    expect(await screen.findByRole("header", { name: "Resolution" })).toBeOnTheScreen();
  });

  it("makes no request for a customer", async () => {
    await signInHandyman("CUSTOMER");
    await renderRouter(appRoutes, { initialUrl: "/admin/job/Jb12abCD" });
    expect(await screen.findByText("Only admin accounts can review applications.")).toBeOnTheScreen();
    expect(api.job).not.toHaveBeenCalled();
  });

  it("tells both sides why staff closed a job", async () => {
    (jobsApi.get as jest.Mock).mockResolvedValue(
      customerJob({ status: "CANCELLED", cancellation: { by: "SYSTEM", reasonCode: "ADMIN_CLOSED" }, events: [{ type: "CANCELLED", by: "SYSTEM", reasonCode: "ADMIN_CLOSED", note: "Nobody has replied.", at: AT }] }),
    );
    await signInHandyman("CUSTOMER");
    await renderRouter(appRoutes, { initialUrl: "/job/Jb12abCD" });
    expect(await screen.findByText("HandySG staff closed this job.")).toBeOnTheScreen();
    expect(screen.getByText("Nobody has replied.")).toBeOnTheScreen();
  });
});
