// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { ApiError } from "@/api/ApiError";
import { handymanJobsApi } from "@/api/handymanJobs";
import { jobsApi } from "@/api/jobs";
import { reportsApi } from "@/api/reports";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { customerJob, handyman, handymanJob } from "@/test/jobFixtures";
import { resetWork, signInHandyman } from "@/test/workSetup";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());
jest.mock("@/api/reports", () => ({ ...jest.requireActual("@/api/reports"), reportsApi: { send: jest.fn() } }));
const jobs = jobsApi as jest.Mocked<typeof jobsApi>;
const work = handymanJobsApi as jest.Mocked<typeof handymanJobsApi>;
const send = reportsApi.send as jest.Mock;

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));

beforeEach(async () => {
  await resetWork();
  await signInHandyman();
  send.mockReset();
});

const fill = async () => {
  await fireEvent.press(screen.getByRole("radio", { name: /^Safety/ }));
  await fireEvent.changeText(screen.getByLabelText("What happened"), "A loose live wire was left out.");
};

describe("report a problem", () => {
  it.each([
    ["CUSTOMER", "/job/Jb12abCD", () => jobs.get.mockResolvedValue(customerJob({ status: "ACCEPTED" }))],
    ["HANDYMAN", "/work/Jb12abCD", () => work.get.mockResolvedValue(handymanJob())],
  ])("%s: from the job page, with a reason, details and a confirmation", async (side, url, arrange) => {
    arrange();
    send.mockResolvedValue({ id: "Rp000001", status: "OPEN", createdAt: "x" });
    await renderRouter(appRoutes, { initialUrl: url });
    await fireEvent.press(await screen.findByRole("button", { name: "Report a problem" }));
    await screen.findByRole("header", { name: "What went wrong?" });
    expect(screen.queryByRole("radio", { checked: true })).toBeNull();
    expect(screen.getByRole("button", { name: "Send report" })).toBeDisabled();
    await fill();
    expect(screen.getByText("In danger right now?")).toBeOnTheScreen();
    await press("Send report");
    expect(send).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByRole("button", { name: "Yes, send it" })).toBeEnabled(), { timeout: CONFIRM_ARM_MS * 4 });
    await press("Yes, send it");
    expect(send).toHaveBeenCalledWith(side, "Jb12abCD", "SAFETY", "A loose live wire was left out.", "access-1");
    expect(await screen.findByRole("header", { name: "Report sent" })).toBeOnTheScreen();
    await press("Back to the job");
    expect(screen).toHavePathname(url);
  });

  it("asks for more than a few characters", async () => {
    await renderRouter(appRoutes, { initialUrl: "/job/Jb12abCD/report" });
    await fireEvent.press(await screen.findByRole("radio", { name: /^Safety/ }));
    await fireEvent.changeText(screen.getByLabelText("What happened"), "bad");
    await press("Send report");
    expect(screen.getByText(/at least 10 characters/)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Yes, send it" })).toBeNull();
  });

  it("says when one is already open", async () => {
    send.mockRejectedValue(new ApiError(409, "report_open", "no"));
    await renderRouter(appRoutes, { initialUrl: "/work/Jb12abCD/report" });
    await screen.findByRole("header", { name: "What went wrong?" });
    await fill();
    await press("Send report");
    await waitFor(() => expect(screen.getByRole("button", { name: "Yes, send it" })).toBeEnabled(), { timeout: CONFIRM_ARM_MS * 4 });
    await press("Yes, send it");
    expect(await screen.findByRole("header", { name: "You’ve already reported this job" })).toBeOnTheScreen();
  });

  it("shows a pill instead of the link while mine is open", async () => {
    jobs.get.mockResolvedValue(customerJob({ status: "ACCEPTED", reportOpen: true }));
    await renderRouter(appRoutes, { initialUrl: "/job/Jb12abCD" });
    expect(await screen.findByText("Problem reported to HandySG")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Report a problem" })).toBeNull();
  });

  it("isn't offered on a job nobody has accepted", async () => {
    jobs.get.mockResolvedValue(customerJob());
    await renderRouter(appRoutes, { initialUrl: "/job/Jb12abCD" });
    await screen.findByRole("header", { name: "Plumber job" });
    expect(screen.queryByRole("button", { name: "Report a problem" })).toBeNull();
  });

  it("is suggested when the handyman can't carry on", async () => {
    jobs.get.mockResolvedValue(customerJob({ status: "IN_PROGRESS", handyman: handyman({ available: false }) }));
    await renderRouter(appRoutes, { initialUrl: "/job/Jb12abCD" });
    expect(await screen.findByText("Your plumber can’t carry on right now")).toBeOnTheScreen();
  });
});
