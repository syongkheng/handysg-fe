// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// The handyman writing and revising a quote.
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { ApiError } from "@/api/ApiError";
import { handymanJobsApi, type HandymanJob } from "@/api/handymanJobs";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { handymanJob, quote } from "@/test/jobFixtures";
import { resetWork, signInHandyman } from "@/test/workSetup";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());
const work = handymanJobsApi as jest.Mocked<typeof handymanJobsApi>;

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));
const confirm = async (name: string) => {
  await waitFor(() => expect(screen.getByRole("button", { name })).toBeEnabled(), { timeout: CONFIRM_ARM_MS * 4 });
  await press(name);
};
const open = async (job: HandymanJob) => {
  work.get.mockResolvedValue(job);
  await renderRouter(appRoutes, { initialUrl: "/work/Jb12abCD" });
  await screen.findByRole("header", { name: "Plumber job" });
};
const type = (label: string, value: string) => fireEvent.changeText(screen.getByLabelText(label), value);

beforeEach(async () => {
  await resetWork();
  await signInHandyman();
});

describe("sending a quote", () => {
  it("totals as you type, reads the figures back, then sends them in cents", async () => {
    work.quote.mockResolvedValue(handymanJob({ status: "QUOTED", quote: quote(), actions: ["SEND_QUOTE"] }));
    await open(handymanJob({ actions: ["SEND_QUOTE"] }));
    await press("Send quote");
    await type("Labour (S$)", "80");
    await type("Parts (S$)", "39.5");
    expect(screen.getByText("S$120.50")).toBeOnTheScreen();
    await type("Note (optional)", "  New trap and seals  ");
    await press("Send quote");
    expect(work.quote).not.toHaveBeenCalled();
    expect(screen.getByText("Labour S$80.00, parts S$39.50 and the S$1.00 call-out fee. Total S$120.50.")).toBeOnTheScreen();
    await confirm("Yes, send quote");
    expect(work.quote).toHaveBeenCalledWith("Jb12abCD", { labourCents: 8000, partsCents: 3950, note: "New trap and seals" }, "access-1");
    expect(await screen.findByText("Waiting for approval")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Labour (S$)")).toBeNull();
    // A quote is waiting: revising it is possible, but no longer the main action.
    expect(screen.getByRole("button", { name: "Revise quote" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Send quote" })).toBeNull();
  });

  it("allows a call-out fee only quote", async () => {
    work.quote.mockResolvedValue(handymanJob({ status: "QUOTED", quote: quote(), actions: [] }));
    await open(handymanJob({ actions: ["SEND_QUOTE"] }));
    await press("Send quote");
    await press("Send quote");
    await confirm("Yes, send quote");
    expect(work.quote).toHaveBeenCalledWith("Jb12abCD", { labourCents: 0, partsCents: 0 }, "access-1");
  });

  it("won't send something that isn't an amount", async () => {
    await open(handymanJob({ actions: ["SEND_QUOTE"] }));
    await press("Send quote");
    await type("Labour (S$)", "1,200");
    expect(screen.getByText("Please use numbers, like 80 or 80.50.")).toBeOnTheScreen();
    expect(screen.getByText("—")).toBeOnTheScreen();
    await press("Send quote");
    expect(screen.queryByRole("button", { name: "Yes, send quote" })).toBeNull();
    expect(work.quote).not.toHaveBeenCalled();
  });

  it("sits beside the travel button as a second action", async () => {
    await open(handymanJob({ actions: ["SEND_QUOTE", "ON_THE_WAY"] }));
    expect(screen.getByRole("button", { name: "I’m on my way" })).toBeOnTheScreen();
    await press("Send a quote");
    expect(screen.getByLabelText("Labour (S$)")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "I’m on my way" })).toBeNull();
    await press("Discard");
    expect(screen.getByRole("button", { name: "I’m on my way" })).toBeOnTheScreen();
  });

  it("starts a revision from the earlier figures", async () => {
    await open(handymanJob({ status: "QUOTED", quote: quote(), actions: ["SEND_QUOTE"] }));
    await press("Revise quote");
    expect(screen.getByLabelText("Labour (S$)").props.value).toBe("80.00");
    expect(screen.getByLabelText("Parts (S$)").props.value).toBe("39.50");
  });

  it("keeps what was typed when the server refuses it", async () => {
    work.quote.mockRejectedValue(new ApiError(400, "invalid_request", "Invalid range - labourCents", "labourCents"));
    await open(handymanJob({ actions: ["SEND_QUOTE"] }));
    await press("Send quote");
    await type("Labour (S$)", "999999");
    await press("Send quote");
    await confirm("Yes, send quote");
    expect(await screen.findByText("That total is more than HandySG allows for one quote. Please check the amounts.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Labour (S$)").props.value).toBe("999999");
  });

  it("closes the form with a notice when the job can no longer take a quote", async () => {
    work.quote.mockRejectedValue(new ApiError(409, "job_state_changed", "This job has changed."));
    await open(handymanJob({ actions: ["SEND_QUOTE"] }));
    await press("Send quote");
    work.get.mockResolvedValue(handymanJob({ status: "CANCELLED", cancellation: { by: "CUSTOMER", reasonCode: null }, address: null, customer: null, actions: [] }));
    await press("Send quote");
    await confirm("Yes, send quote");
    expect(await screen.findByText("Your quote form was closed, as this job can’t take a quote now.")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Labour (S$)")).toBeNull();
  });
});

describe("a declined extra quote", () => {
  const events = [
    { type: "QUOTE_SENT" as const, by: "HANDYMAN" as const, reasonCode: null, note: null, at: "2026-11-22T11:48:00+08:00" },
    { type: "QUOTE_DECLINED" as const, by: "CUSTOMER" as const, reasonCode: null, note: null, at: "2026-11-22T11:50:00+08:00" },
  ];

  it("is said while the work goes on, and not once it's marked done", async () => {
    await open(handymanJob({ status: "IN_PROGRESS", events, actions: ["DONE"] }));
    expect(screen.getByText("Your quote was declined")).toBeOnTheScreen();
    screen.unmount();
    await open(handymanJob({ status: "DONE", events, actions: [] }));
    expect(screen.queryByText("Your quote was declined")).toBeNull();
  });
});
