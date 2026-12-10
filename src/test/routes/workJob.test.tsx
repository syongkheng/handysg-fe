// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// The handyman's page for a job they hold: one primary action from the server's actions[].
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import * as Linking from "expo-linking";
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
const button = (name: string) => screen.queryByRole("button", { name });

beforeEach(async () => {
  await resetWork();
  await signInHandyman();
});

describe("a job I hold", () => {
  it("shows the address, the customer and where it's got to", async () => {
    await open(handymanJob());
    expect(screen.getByText("406 ANG MO KIO AVENUE 10, #05-123")).toBeOnTheScreen();
    expect(screen.getByText("Singapore 560406")).toBeOnTheScreen();
    expect(screen.getByText("Customer: tan_ah_kow")).toBeOnTheScreen();
    expect(screen.getByText("Send your quote when you know the cost")).toBeOnTheScreen();
  });

  it("opens Maps with the postal code only", async () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    await open(handymanJob());
    await press("Open in Maps");
    expect(openURL).toHaveBeenCalledWith("https://www.google.com/maps/search/?api=1&query=Singapore%20560406");
    openURL.mockRejectedValue(new Error("no app"));
    await press("Open in Maps");
    expect(await screen.findByText("Search for 560406 in your maps app.")).toBeOnTheScreen();
    openURL.mockRestore();
  });

  it("offers only what the server allows", async () => {
    await open(handymanJob({ actions: [] }));
    for (const name of ["I’m on my way", "I’ve arrived", "Start work", "Mark as done", "Give up this job", "Customer not home"]) expect(button(name)).toBeNull();
  });

  it("sets off with an optional estimate, after confirming", async () => {
    await open(handymanJob({ actions: ["ON_THE_WAY", "RELEASE"] }));
    expect(screen.queryByRole("radio", { checked: true })).toBeNull();
    await fireEvent.press(screen.getByRole("radio", { name: "30 min" }));
    await press("I’m on my way");
    expect(work.onTheWay).not.toHaveBeenCalled();
    expect(screen.getByText(/They’ll see that you’re on your way, about 30 minutes by your estimate\. They’ll also see where you are on a map/)).toBeOnTheScreen();
    work.onTheWay.mockResolvedValue(handymanJob({ visitStatus: "ON_THE_WAY", etaMinutes: 30, actions: ["ARRIVED"] }));
    await confirm("Yes, I’m on my way");
    expect(work.onTheWay).toHaveBeenCalledWith("Jb12abCD", 30, "access-1");
    expect(await screen.findByRole("button", { name: "I’ve arrived" })).toBeOnTheScreen();
    expect(screen.getByText("On the way")).toBeOnTheScreen();
  });

  it("a second tap on an estimate takes it back", async () => {
    work.onTheWay.mockResolvedValue(handymanJob({ visitStatus: "ON_THE_WAY", actions: ["ARRIVED"] }));
    await open(handymanJob({ actions: ["ON_THE_WAY"] }));
    await fireEvent.press(screen.getByRole("radio", { name: "15 min" }));
    await fireEvent.press(screen.getByRole("radio", { name: "15 min" }));
    await press("I’m on my way");
    await confirm("Yes, I’m on my way");
    expect(work.onTheWay).toHaveBeenCalledWith("Jb12abCD", undefined, "access-1");
  });

  it.each([
    ["ARRIVED", "I’ve arrived", "Yes, I’ve arrived", "arrived"],
    ["START", "Start work", "Yes, start work", "start"],
    ["DONE", "Mark as done", "Yes, mark it done", "done"],
  ] as const)("%s: confirms, then sends", async (action, label, yes, call) => {
    work[call].mockResolvedValue(handymanJob({ status: "DONE", address: null, customer: null, actions: [] }));
    await open(handymanJob({ status: "CONFIRMED", actions: [action] }));
    await press(label);
    expect(work[call]).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: yes })).toBeDisabled();
    await confirm(yes);
    expect(work[call]).toHaveBeenCalledWith("Jb12abCD", "access-1");
    expect(await screen.findByText("Awaiting confirmation")).toBeOnTheScreen();
    expect(screen.queryByText(/406 ANG MO KIO/)).toBeNull();
    expect(screen.getByText(/The address is hidden now you’ve marked the job done/)).toBeOnTheScreen();
  });

  it("when it's changed meanwhile (409), says so and reloads", async () => {
    work.start.mockRejectedValue(new ApiError(409, "job_state_changed", "This job has changed."));
    await open(handymanJob({ status: "CONFIRMED", actions: ["START"] }));
    work.get.mockResolvedValue(handymanJob({ status: "CANCELLED", cancellation: { by: "CUSTOMER", reasonCode: null }, address: null, customer: null, actions: [] }));
    await press("Start work");
    await confirm("Yes, start work");
    expect(await screen.findByText("The customer cancelled this job.")).toBeOnTheScreen();
    expect(screen.getByText("This job has changed.")).toBeOnTheScreen();
    expect(screen.queryByText(/406 ANG MO KIO/)).toBeNull();
    expect(screen.getByText("The address is hidden now the job is finished.")).toBeOnTheScreen();
  });

  it("tells the handyman why the customer says it isn't finished", async () => {
    const at = "2026-11-22T11:48:00+08:00";
    await open(
      handymanJob({
        status: "IN_PROGRESS",
        actions: ["DONE"],
        events: [
          { type: "DONE", by: "HANDYMAN", reasonCode: null, note: null, at },
          { type: "NOT_DONE", by: "CUSTOMER", reasonCode: null, note: "The tap still drips.", at },
        ],
      }),
    );
    expect(screen.getByText("The tap still drips.")).toBeOnTheScreen();
  });

  it("shows the quote and how payment works", async () => {
    await open(handymanJob({ status: "QUOTED", quote: quote(), actions: [] }));
    expect(screen.getByText("S$120.50")).toBeOnTheScreen();
    expect(screen.getByText("HandySG doesn’t take payment in the app yet. The customer pays you directly after the job is done.")).toBeOnTheScreen();
  });
});

describe("giving a job up", () => {
  it("needs a reason, with nothing picked for you, then a confirmation", async () => {
    work.release.mockResolvedValue({ released: true });
    await open(handymanJob({ actions: ["RELEASE"] }));
    await press("Give up this job");
    expect(screen.getByText("The customer will see your reason and any note you add.")).toBeOnTheScreen();
    expect(screen.getByText(/^The customer can read this\./)).toBeOnTheScreen();
    expect(screen.queryByRole("radio", { checked: true })).toBeNull();
    expect(screen.getByRole("button", { name: "Give up job" })).toBeDisabled();
    await fireEvent.press(screen.getByRole("radio", { name: /^It’s too far/ }));
    await fireEvent.changeText(screen.getByLabelText("Note (optional)"), "  Van broke down  ");
    await press("Give up job");
    expect(work.release).not.toHaveBeenCalled();
    await confirm("Yes, give it up");
    expect(work.release).toHaveBeenCalledWith("Jb12abCD", "TOO_FAR", "Van broke down", "access-1");
    expect(await screen.findByText("You gave up this job")).toBeOnTheScreen();
    await press("Go to Work");
    expect(screen).toHavePathname("/work");
  });

  it("can be backed out of", async () => {
    await open(handymanJob({ actions: ["RELEASE"] }));
    await press("Give up this job");
    await press("Keep this job");
    expect(screen.queryByRole("radio")).toBeNull();
  });

  it("puts the page's main action away while it's open", async () => {
    await open(handymanJob({ actions: ["ON_THE_WAY", "RELEASE"] }));
    await press("Give up this job");
    expect(button("I’m on my way")).toBeNull();
    expect(screen.queryByRole("radiogroup", { name: "Arrival estimate" })).toBeNull();
    await press("Keep this job");
    expect(screen.getByRole("button", { name: "I’m on my way" })).toBeOnTheScreen();
  });

  it("closes the job when no one is home", async () => {
    work.release.mockResolvedValue({ released: true });
    await open(handymanJob({ visitStatus: "ARRIVED", actions: ["SEND_QUOTE", "RELEASE", "CUSTOMER_NOT_HOME"] }));
    await press("Customer not home");
    await confirm("Yes, no one is home");
    expect(work.release).toHaveBeenCalledWith("Jb12abCD", "CUSTOMER_NOT_HOME", undefined, "access-1");
    expect(await screen.findByText("Job closed")).toBeOnTheScreen();
  });
});

describe("My work", () => {
  it("lists active jobs above past ones and opens them", async () => {
    work.list.mockResolvedValue([handymanJob(), handymanJob({ id: "Old00001", description: "Old tap.", status: "COMPLETED", actions: [] })]);
    work.get.mockResolvedValue(handymanJob());
    await renderRouter(appRoutes, { initialUrl: "/work" });
    await fireEvent.press(await screen.findByRole("radio", { name: "My work" }));
    expect(await screen.findByRole("header", { name: "Active" })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Past" })).toBeOnTheScreen();
    await act(async () => {
      await press(/^Leaking pipe/);
    });
    expect(screen).toHavePathname("/work/Jb12abCD");
  });

  it("says when there's nothing yet", async () => {
    await renderRouter(appRoutes, { initialUrl: "/work" });
    await fireEvent.press(await screen.findByRole("radio", { name: "My work" }));
    expect(await screen.findByText("Jobs you accept show up here.")).toBeOnTheScreen();
  });
});
