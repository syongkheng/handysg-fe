// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// Proposing a new time after a job is accepted, and answering it, from either side.
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { ApiError } from "@/api/ApiError";
import { handymanJobsApi } from "@/api/handymanJobs";
import { jobsApi, type JobOptions, type TimeChange } from "@/api/jobs";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { notificationTitle } from "@/features/notify/wording";
import { customerJob, handymanJob } from "@/test/jobFixtures";
import { resetWork, signInHandyman } from "@/test/workSetup";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn(), proposeTime: jest.fn(), answerTime: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());
const jobs = jobsApi as jest.Mocked<typeof jobsApi>;
const work = handymanJobsApi as jest.Mocked<typeof handymanJobsApi>;

const OPTIONS: JobOptions = {
  callOutFeeCents: 100,
  currency: "SGD",
  timeSlots: [
    { id: "MORNING", label: "9am – 12pm" },
    { id: "AFTERNOON", label: "12pm – 3pm" },
    { id: "EVENING", label: "3pm – 6pm" },
  ],
  dates: [{ date: "2030-01-08", timeSlots: ["MORNING", "AFTERNOON", "EVENING"] }],
  descriptionMin: 10,
  descriptionMax: 1000,
  maxPhotos: 3,
  photoMaxBytes: 10_485_760,
  urgentExpiryHours: 24,
  sameDayLeadMinutes: 60,
};
const proposal = (proposedBy: TimeChange["proposedBy"]): TimeChange => ({ id: "Tc12abCD", proposedBy, scheduledDate: "2030-01-09", timeSlot: "AFTERNOON", createdAt: "2026-12-06T10:00:00+08:00" });

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));
const choose = (name: string | RegExp) => fireEvent.press(screen.getByRole("radio", { name }));
const confirm = async (name: string) => {
  await waitFor(() => expect(screen.getByRole("button", { name })).toBeEnabled(), { timeout: CONFIRM_ARM_MS * 4 });
  await press(name);
};
const open = async (url: string) => {
  await renderRouter(appRoutes, { initialUrl: url });
  await screen.findByRole("header", { name: "Plumber job" });
};

beforeEach(async () => {
  await resetWork();
  await signInHandyman();
  Object.values(jobs).forEach((f) => f.mockReset());
  jobs.list.mockResolvedValue([]);
  jobs.options.mockResolvedValue(OPTIONS);
});

describe("the customer", () => {
  const accepted = customerJob({ status: "ACCEPTED", actions: ["CANCEL", "PROPOSE_TIME"] });

  it("proposes a new time after reading it back", async () => {
    jobs.get.mockResolvedValue(accepted);
    jobs.proposeTime.mockResolvedValue({ ...accepted, actions: ["PROPOSE_TIME", "WITHDRAW_TIME"], timeChange: proposal("CUSTOMER") });
    await open("/job/Jb12abCD");
    await press("Propose a new time");
    expect(screen.queryByRole("radio", { name: /Urgent/ })).toBeNull();
    await choose("12pm – 3pm");
    await press("Send proposal");
    expect(screen.getByText("Propose Tue 8 Jan, 12pm – 3pm?")).toBeOnTheScreen();
    expect(jobs.proposeTime).not.toHaveBeenCalled();
    await confirm("Yes, send it");
    expect(jobs.proposeTime).toHaveBeenCalledWith("Jb12abCD", { scheduledDate: "2030-01-08", timeSlot: "AFTERNOON" }, "access-1");
    expect(await screen.findByText("Waiting for a reply")).toBeOnTheScreen();
  });

  it("won't send the time it's already booked for", async () => {
    jobs.get.mockResolvedValue(accepted);
    await open("/job/Jb12abCD");
    await press("Propose a new time");
    await choose("9am – 12pm");
    await press("Send proposal");
    expect(screen.getByText("That’s when it’s booked now. Please pick another day or time.")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Yes, send it" })).toBeNull();
  });

  it("closes the form, and says so, once the job no longer allows it", async () => {
    jobs.get.mockResolvedValue(accepted);
    jobs.proposeTime.mockRejectedValue(new ApiError(409, "job_started", "x"));
    await open("/job/Jb12abCD");
    await press("Propose a new time");
    await choose("12pm – 3pm");
    await press("Send proposal");
    jobs.get.mockResolvedValue(customerJob({ status: "IN_PROGRESS", actions: [] }));
    await confirm("Yes, send it");
    expect(await screen.findByText("The new time form was closed, as the time can’t be changed now.")).toBeOnTheScreen();
    expect(screen.getByText("Work has started, so the time can’t be changed now.")).toBeOnTheScreen();
  });

  it("accepts the handyman's proposal only after choosing and confirming", async () => {
    const asked = { ...accepted, actions: ["ACCEPT_TIME" as const, "DECLINE_TIME" as const], timeChange: proposal("HANDYMAN") };
    jobs.get.mockResolvedValue(asked);
    jobs.answerTime.mockResolvedValue({ ...accepted, timeSlot: "AFTERNOON" });
    await open("/job/Jb12abCD");
    expect(screen.queryByRole("button", { name: /new time$/ })).toBeNull();
    await choose(/^Accept the new time/);
    await press("Accept new time");
    await confirm("Yes, move it");
    expect(jobs.answerTime).toHaveBeenCalledWith("Jb12abCD", "accept", "Tc12abCD", "access-1");
    await waitFor(() => expect(screen.queryByText("New time proposed")).toBeNull());
  });

  it("says when the proposal changed meanwhile", async () => {
    const asked = { ...accepted, actions: ["ACCEPT_TIME" as const, "DECLINE_TIME" as const], timeChange: proposal("HANDYMAN") };
    jobs.get.mockResolvedValueOnce(asked).mockResolvedValue(accepted);
    jobs.answerTime.mockRejectedValue(new ApiError(409, "proposal_changed", "x"));
    await open("/job/Jb12abCD");
    await choose(/^Decline it/);
    await press("Decline new time");
    await confirm("Yes, decline");
    expect(await screen.findByText("The proposed time changed in the meantime. Please check what’s here now.")).toBeOnTheScreen();
  });
});

describe("the handyman", () => {
  it("withdraws their own proposal", async () => {
    const mine = handymanJob({ actions: ["PROPOSE_TIME", "WITHDRAW_TIME"], timeChange: proposal("HANDYMAN") });
    work.get.mockResolvedValue(mine);
    work.answerTime.mockResolvedValue(handymanJob({ actions: ["PROPOSE_TIME"] }));
    await open("/work/Jb12abCD");
    await press("Withdraw proposal");
    await confirm("Yes, withdraw");
    expect(work.answerTime).toHaveBeenCalledWith("Jb12abCD", "withdraw", "Tc12abCD", "access-1");
  });

  it("puts the next step away while proposing, and can't accept while lapsed", async () => {
    work.get.mockResolvedValue(handymanJob({ actions: ["ON_THE_WAY", "PROPOSE_TIME", "DECLINE_TIME"], timeChange: proposal("CUSTOMER") }));
    await open("/work/Jb12abCD");
    expect(screen.getByRole("radio", { name: "Accept the new time. Not available right now" })).toBeDisabled();
    await press("Propose a different time");
    expect(screen.queryByRole("button", { name: "I’m on my way" })).toBeNull();
    await press("Discard");
    expect(screen.getByRole("button", { name: "I’m on my way" })).toBeOnTheScreen();
  });
});

describe("notice wording", () => {
  it.each([
    ["TIME_PROPOSED", "HANDYMAN", "Your plumber proposed a new time"],
    ["TIME_ACCEPTED", "CUSTOMER", "You accepted the new time"],
  ] as const)("%s by %s, to the customer", (type, by, words) => {
    expect(notificationTitle({ type, side: "CUSTOMER", by, reasonCode: null, trade: "PLUMBER" })).toBe(words);
  });
});
