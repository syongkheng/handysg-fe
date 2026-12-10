// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// The customer following the visit, confirming the work, or cancelling.
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { ApiError } from "@/api/ApiError";
import { authApi } from "@/api/auth";
import { jobsApi, type CustomerJob } from "@/api/jobs";
import { tokenStore } from "@/auth/tokenStore";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { visibleText } from "@/features/jobs/visibleText";
import { tokens } from "@/test/authApiMock";
import { customerJob, handyman, quote } from "@/test/jobFixtures";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(() => Promise.resolve([])), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/jobs", () => ({
  ...jest.requireActual("@/api/jobs"),
  jobsApi: Object.fromEntries(["options", "post", "list", "get", "update", "cancel", "approveQuote", "declineQuote", "confirmDone", "notDone"].map((k) => [k, jest.fn()])),
}));
const auth = authApi as jest.Mocked<typeof authApi>;
const jobs = jobsApi as jest.Mocked<typeof jobsApi>;

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));
const choose = (name: RegExp) => fireEvent.press(screen.getByRole("radio", { name }));
const confirm = async (name: string) => {
  await waitFor(() => expect(screen.getByRole("button", { name })).toBeEnabled(), { timeout: CONFIRM_ARM_MS * 4 });
  await press(name);
};
const open = async (job: CustomerJob) => {
  jobs.get.mockResolvedValue(job);
  await renderRouter(appRoutes, { initialUrl: "/job/Jb12abCD" });
  await screen.findByRole("header", { name: "Plumber job" });
};
const approved = quote({ status: "APPROVED" });
const done = () => customerJob({ status: "DONE", quote: approved, approvedQuote: approved, actions: ["CONFIRM_DONE", "NOT_DONE"] });

beforeEach(async () => {
  jest.clearAllMocks();
  Object.values(auth).forEach((f) => f.mockReset());
  Object.values(jobs).forEach((f) => (f as jest.Mock).mockReset());
  auth.listAddresses.mockResolvedValue([]);
  await tokenStore.set("refresh-1");
  auth.refresh.mockResolvedValue(tokens());
});

describe("the visit", () => {
  const AT = "2020-11-22T13:05:00+08:00";

  it("says who is on the way, their own estimate and since when", async () => {
    await open(customerJob({ status: "ACCEPTED", visitStatus: "ON_THE_WAY", visitStatusChangedAt: AT, etaMinutes: 30 }));
    expect(screen.getByText("Samuel Tan is on the way")).toBeOnTheScreen();
    expect(screen.getByText("About 30 min, by their own estimate. Since 22 Nov 2020, 1:05pm.")).toBeOnTheScreen();
    expect(screen.getByText("On the way")).toBeOnTheScreen();
  });

  it("says when they've arrived", async () => {
    await open(customerJob({ status: "CONFIRMED", visitStatus: "ARRIVED", visitStatusChangedAt: AT, approvedQuote: approved, quote: approved }));
    expect(screen.getByText("Samuel Tan has arrived")).toBeOnTheScreen();
  });

  it("says a job sent back is with the handyman", async () => {
    await open(customerJob({ status: "IN_PROGRESS", events: [{ type: "NOT_DONE", by: "CUSTOMER", reasonCode: null, note: "Still drips.", at: AT }] }));
    expect(screen.getByText("It’s back with Samuel Tan to finish.")).toBeOnTheScreen();
  });
});

describe("is the job done?", () => {
  it("preselects nothing and offers no button until the customer chooses", async () => {
    await open(done());
    expect(screen.getByText("Confirm it’s done")).toBeOnTheScreen(); // the status pill
    expect(screen.queryByRole("radio", { checked: true })).toBeNull();
    expect(screen.queryByRole("button", { name: "Confirm it’s done" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Send it back" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Cancel job" })).toBeNull();
  });

  it("yes: submit, confirm, and the job is done", async () => {
    jobs.confirmDone.mockResolvedValue(customerJob({ status: "COMPLETED", handyman: handyman({ fullName: null, licenceNo: null }), approvedQuote: approved, quote: approved }));
    await open(done());
    await choose(/^Yes, it’s done/);
    await press("Confirm it’s done");
    expect(jobs.confirmDone).not.toHaveBeenCalled();
    await confirm("Yes, close the job");
    expect(jobs.confirmDone).toHaveBeenCalledWith("Jb12abCD", "access-1");
    expect(await screen.findByText("Done · current")).toBeOnTheScreen();
    expect(screen.queryByRole("radio")).toBeNull();
    // Job details are folded once the job is no longer open.
    expect(screen.queryByText("Handymen can’t see this address now.")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Job details" }));
    expect(screen.getByText("Handymen can’t see this address now.")).toBeOnTheScreen();
  });

  it("not yet: needs a real note, then confirms and sends it", async () => {
    jobs.notDone.mockResolvedValue(customerJob({ status: "IN_PROGRESS" }));
    await open(done());
    await choose(/^Not yet/);
    await fireEvent.changeText(screen.getByLabelText("What still needs doing?"), `drip${"​".repeat(20)}`);
    await press("Send it back");
    expect(screen.getByText("Please say what’s left to do, in at least 10 characters.")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Yes, send it back" })).toBeNull();
    await fireEvent.changeText(screen.getByLabelText("What still needs doing?"), "  The tap still drips.  ");
    await press("Send it back");
    await confirm("Yes, send it back");
    expect(jobs.notDone).toHaveBeenCalledWith("Jb12abCD", "The tap still drips.", "access-1");
  });

  it("shows why an answer failed, and reloads on a 409", async () => {
    jobs.confirmDone.mockRejectedValue(new ApiError(409, "job_state_changed", "This job has changed."));
    await open(done());
    await choose(/^Yes, it’s done/);
    await press("Confirm it’s done");
    await confirm("Yes, close the job");
    expect(await screen.findByText("This job has changed.")).toBeOnTheScreen();
    await waitFor(() => expect(jobs.get).toHaveBeenCalledTimes(2));
  });

  it("ignores blank and invisible characters", () => {
    expect(visibleText(" ​⁠﻿ ")).toBe("");
    expect(visibleText("  still drips ")).toBe("still drips");
  });
});

describe("cancelling after someone accepted", () => {
  const accepted = () => customerJob({ status: "ACCEPTED", actions: ["CANCEL"] });
  const cancelled = () => customerJob({ status: "CANCELLED", handyman: handyman({ fullName: null, licenceNo: null }), cancellation: { by: "CUSTOMER", reasonCode: null } });
  const NOTE = "HandySG doesn’t charge a fee in the app. Cancellation rules may be added later.";

  it("offers an optional reason, names no fee amount, and confirms", async () => {
    jobs.cancel.mockResolvedValue(cancelled());
    await open(accepted());
    await press("Cancel job");
    expect(screen.getByText(NOTE)).toBeOnTheScreen();
    expect(screen.queryByRole("radio", { checked: true })).toBeNull();
    await choose(/^My plans changed/);
    await press("Cancel job");
    expect(jobs.cancel).not.toHaveBeenCalled();
    expect(screen.getByText(`Your plumber will see that you cancelled. ${NOTE}`)).toBeOnTheScreen();
    await confirm("Yes, cancel job");
    expect(jobs.cancel).toHaveBeenCalledWith("Jb12abCD", "access-1", "CHANGED_PLANS");
    expect(await screen.findByText("You cancelled this job.")).toBeOnTheScreen();
  });

  it("works without a reason, and can be backed out of", async () => {
    jobs.cancel.mockResolvedValue(cancelled());
    await open(accepted());
    await press("Cancel job");
    await press("Keep job");
    expect(screen.queryByRole("radio")).toBeNull();
    await press("Cancel job");
    await press("Cancel job");
    await confirm("Yes, cancel job");
    expect(jobs.cancel).toHaveBeenCalledWith("Jb12abCD", "access-1", undefined);
  });

  it("if work has started (409), says so and reloads", async () => {
    jobs.cancel.mockRejectedValue(new ApiError(409, "job_started", "Work has started, so this job can’t be cancelled here."));
    await open(accepted());
    jobs.get.mockResolvedValue(customerJob({ status: "IN_PROGRESS" }));
    await press("Cancel job");
    await press("Cancel job");
    await confirm("Yes, cancel job");
    expect(await screen.findByText("Work has started, so this job can’t be cancelled here.")).toBeOnTheScreen();
    await waitFor(() => expect(screen.queryByRole("button", { name: "Cancel job" })).toBeNull());
  });
});
