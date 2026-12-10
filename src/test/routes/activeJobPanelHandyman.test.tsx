// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// The Active job panel on the handyman's side, one shared list of their jobs, and a person who is both customer and handyman.
import { act, fireEvent, screen, within } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { handymanJobsApi } from "@/api/handymanJobs";
import { jobsApi } from "@/api/jobs";
import { customerJob, handymanJob } from "@/test/jobFixtures";
import { approval, resetWork, signInHandyman } from "@/test/workSetup";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());
const work = handymanJobsApi as jest.Mocked<typeof handymanJobsApi>;
const jobs = jobsApi as jest.Mocked<typeof jobsApi>;
const applications = jest.requireMock("@/api/handyman").handymanApi.applications as jest.Mock;

const mine = (over: Parameters<typeof handymanJob>[0] = {}) => handymanJob({ id: "Hj000001", ...over });
const panel = () => screen.queryByTestId("pinned-job");
const open = async (url = "/") => {
  await renderRouter(appRoutes, { initialUrl: url });
  await act(async () => {});
};

beforeEach(async () => {
  await resetWork();
  await signInHandyman();
});

describe("the handyman's Active job panel", () => {
  it("shows the job in progress, what to do next and no personal details, and opens the job", async () => {
    work.list.mockResolvedValue([mine({ visitStatus: "ON_THE_WAY", actions: ["ARRIVED", "RELEASE"], description: "Heater, call 91234567" })]);
    work.get.mockResolvedValue(mine());
    await open();
    const button = await screen.findByRole("button", { name: "Your job in progress. Plumber. On the way. You’re on your way. Send the quote once you’ve seen the job. Opens the job." });
    const inside = within(screen.getByTestId("pinned-job"));
    expect(inside.queryByText("Your job in progress")).toBeNull();
    expect(inside.getByText("On the way")).toBeOnTheScreen();
    expect(inside.queryByText(/tan_ah_kow|ANG MO KIO|560406|AMK Court|91234567|Heater/i)).toBeNull();
    await fireEvent.press(button);
    expect(screen).toHavePathname("/work/Hj000001");
    expect(panel()).toBeNull();
  });

  it("has a warning look and says it needs the handyman when a new time waits for their answer", async () => {
    work.list.mockResolvedValue([mine({ actions: ["ACCEPT_TIME", "DECLINE_TIME", "RELEASE"] })]);
    await open();
    expect(await screen.findByRole("button", { name: /^Needs you\. Your job in progress\. Plumber\. New time to answer\./ })).toBeOnTheScreen();
    expect(within(screen.getByTestId("pinned-job")).getByText("Needs you")).toBeOnTheScreen();
  });

  it("counts the other jobs and its +N more opens Work, My work", async () => {
    work.list.mockResolvedValue([mine({ id: "Hj1", status: "IN_PROGRESS", actions: ["DONE"] }), mine({ id: "Hj2", status: "QUOTED", actions: ["RELEASE"] })]);
    await open();
    await fireEvent.press(await screen.findByRole("button", { name: "1 more active job. Opens your work." }));
    expect(screen).toHavePathname("/work");
    expect(await screen.findByRole("header", { name: "Active" })).toBeOnTheScreen();
  });

  it("shows nothing for open, finished or cancelled jobs, or none", async () => {
    work.list.mockResolvedValue([mine({ status: "COMPLETED", actions: [] }), mine({ id: "Hj2", status: "CANCELLED", actions: [] })]);
    await open();
    await screen.findByText("Your jobs");
    expect(panel()).toBeNull();
  });

  it("asks once for the panel, the Work tab's My work list and a return to the tab", async () => {
    work.list.mockResolvedValue([mine()]);
    await open();
    await screen.findByTestId("pinned-job");
    expect(work.list).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByRole("button", { name: /^Work/ }));
    await fireEvent.press(await screen.findByRole("radio", { name: "My work" }));
    expect(await screen.findByText("Active")).toBeOnTheScreen();
    expect(work.list).toHaveBeenCalledTimes(1);
  });
});

describe("who asks for the handyman's jobs", () => {
  it("a lapsed handyman still sees their jobs, so it asks", async () => {
    applications.mockResolvedValue([approval({ status: "EXPIRED" })]);
    work.list.mockResolvedValue([mine()]);
    await open();
    await screen.findByTestId("pinned-job");
    expect(work.list).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["a suspended handyman", () => applications.mockResolvedValue([approval({ suspended: true })])],
    ["a customer who isn't a handyman", () => applications.mockResolvedValue([])],
    ["a handyman applicant still waiting", () => applications.mockResolvedValue([approval({ status: "PENDING" })])],
  ])("%s makes no request and has no panel", async (_name, set) => {
    set();
    work.list.mockResolvedValue([mine()]);
    await open();
    await act(async () => {});
    expect(work.list).not.toHaveBeenCalled();
    expect(panel()).toBeNull();
  });

  it("staff make no request", async () => {
    await resetWork();
    await signInHandyman("ADMIN");
    await open();
    expect(work.list).not.toHaveBeenCalled();
  });

  it("guests make no request", async () => {
    await resetWork();
    await open();
    expect(work.list).not.toHaveBeenCalled();
  });
});

describe("a person who is both customer and handyman", () => {
  const booked = (over: Parameters<typeof customerJob>[0] = {}) => customerJob({ id: "Jb000001", status: "ACCEPTED", actions: ["CANCEL"], ...over });

  it("shows one panel: the handyman's job when it is further along, labelled 'Your job'", async () => {
    jobs.list.mockResolvedValue([booked()]);
    work.list.mockResolvedValue([mine({ status: "IN_PROGRESS", actions: ["DONE"], trade: "ELECTRICIAN" })]);
    await open();
    expect(await screen.findByText("Your job")).toBeOnTheScreen();
    expect(screen.getAllByTestId("pinned-job")).toHaveLength(1);
    expect(within(screen.getByTestId("pinned-job")).getByText(/^Electrician/)).toBeOnTheScreen();
  });

  it("shows the customer's booking when an answer is due, labelled 'Needs you'", async () => {
    jobs.list.mockResolvedValue([booked({ status: "QUOTED", actions: ["APPROVE_QUOTE", "CANCEL"] })]);
    work.list.mockResolvedValue([mine({ status: "IN_PROGRESS", actions: ["DONE"] })]);
    await open();
    expect(await screen.findByRole("button", { name: /^Needs you\. Your booking\. Plumber\. Quote to approve/ })).toBeOnTheScreen();
    expect(screen.getAllByTestId("pinned-job")).toHaveLength(1);
  });

  it("goes to the customer's booking on a tie, and labels it 'Your booking'", async () => {
    jobs.list.mockResolvedValue([booked({ visitStatus: "ON_THE_WAY" })]);
    work.list.mockResolvedValue([mine({ visitStatus: "ON_THE_WAY", actions: ["ARRIVED"] })]);
    await open();
    expect(await screen.findByText("Your booking")).toBeOnTheScreen();
    expect(screen.queryByText("Your job")).toBeNull();
  });
});
