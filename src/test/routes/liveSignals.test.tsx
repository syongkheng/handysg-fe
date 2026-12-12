// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// The live stream through the real root layout: what a signal refreshes, and the banner it shows.
import { act, fireEvent, screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { Text } from "react-native";
import { jobsApi } from "@/api/jobs";
import { handymanJobsApi } from "@/api/handymanJobs";
import { notificationsApi } from "@/api/notifications";
import RootLayout from "@/app/_layout";
import { runEventStream, type EventSignal, type JobSignal, type StreamHandlers } from "@/features/events/eventStream";
import { MyJobsProvider } from "@/features/jobs/MyJobsProvider";
import { useHandymanApplications } from "@/features/handyman/useHandymanApplications";
import { useNotifications } from "@/features/notify/useNotifications";
import { HandymanJobsProvider } from "@/features/work/HandymanJobsProvider";
import { useAvailableCount } from "@/features/work/useAvailableCount";
import { resetWork, signInHandyman } from "@/test/workSetup";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());

const stream = runEventStream as jest.Mock;
const signal = (over: Partial<JobSignal> = {}): EventSignal => ({ type: "message", jobId: "Jb000001", kind: "MESSAGE", side: "CUSTOMER", by: "HANDYMAN", trade: "PLUMBER", ...over });

function Probe() {
  useNotifications();
  useHandymanApplications();
  useAvailableCount("approved", async () => {});
  return <Text>probe</Text>;
}
const Screen = () => (
  <MyJobsProvider>
    <HandymanJobsProvider access="approved">
      <Probe />
    </HandymanJobsProvider>
  </MyJobsProvider>
);

const handlers = (): StreamHandlers => stream.mock.calls.at(-1)[2];
const counts = () => ({
  mine: (jobsApi.list as jest.Mock).mock.calls.length,
  work: (handymanJobsApi.list as jest.Mock).mock.calls.length,
  count: (handymanJobsApi.availableCount as jest.Mock).mock.calls.length,
  notices: (notificationsApi.list as jest.Mock).mock.calls.length,
});

beforeEach(async () => {
  jest.useFakeTimers();
  await resetWork();
  await signInHandyman();
  (jest.requireMock("@/api/handyman").handymanApi.applications as jest.Mock).mockResolvedValue([]);
  stream.mockClear();
  (notificationsApi.list as jest.Mock).mockClear();
});

afterEach(() => jest.useRealTimers());

/** Wait out the signal debounce. */
const settle = (ms = 400) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));

async function open() {
  await renderRouter({ _layout: RootLayout, index: Screen, "job/[id]/messages": () => <Text>chat page</Text>, handyman: () => <Text>applications page</Text>, "support/[id]": () => <Text>support page</Text> }, { initialUrl: "/" });
  await screen.findByText("probe");
  await act(async () => {});
}

describe("the live stream in the app", () => {
  it("opens once signed in; a connect right after the first load doesn't fetch it all again", async () => {
    await open();
    expect(stream).toHaveBeenCalledTimes(1);
    expect(stream.mock.calls[0][0]).toBe("access-1");
    const before = counts();
    await act(async () => handlers().onOpen());
    expect(counts()).toEqual(before);
  });

  it("a (re)connect once those loads are older refreshes every shared list once", async () => {
    await open();
    const before = counts();
    const now = Date.now();
    const spy = jest.spyOn(Date, "now").mockReturnValue(now + 10_000);
    await act(async () => handlers().onOpen());
    spy.mockRestore();
    const after = counts();
    expect(after.mine).toBe(before.mine + 1);
    expect(after.work).toBe(before.work + 1);
    expect(after.count).toBe(before.count + 1);
    expect(after.notices).toBe(before.notices + 1);
  });

  it("a burst of signals refreshes the lists, the count and the unread number once each", async () => {
    await open();
    await act(async () => handlers().onOpen());
    await settle();
    const before = counts();
    await act(async () => {
      handlers().onSignal(signal({ kind: "ACCEPTED", type: "job" }));
      handlers().onSignal(signal());
      handlers().onSignal(signal());
    });
    expect(counts()).toEqual(before);
    await settle();
    const after = counts();
    expect(after.mine).toBe(before.mine + 1);
    expect(after.work).toBe(before.work + 1);
    expect(after.count).toBe(before.count + 1);
    expect(after.notices).toBe(before.notices + 1);
  });

  it("shows the banner over the app, with the trade and no content, and opens the chat on a tap", async () => {
    await open();
    await act(async () => handlers().onOpen());
    await act(async () => handlers().onSignal(signal({ ...({ body: "call me on 91234567" } as object) })));
    expect(await screen.findByText("New message")).toBeOnTheScreen();
    expect(screen.getByText("Plumber job")).toBeOnTheScreen();
    expect(screen.queryByText(/91234567/)).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "New message. Plumber job. Opens it." }));
    expect(await screen.findByText("chat page")).toBeOnTheScreen();
    expect(screen).toHavePathname("/job/Jb000001/messages");
  });

  it("shows no banner for the person's own action", async () => {
    await open();
    await act(async () => handlers().onOpen());
    await act(async () => handlers().onSignal(signal({ by: "CUSTOMER" })));
    expect(screen.queryByText("New message")).toBeNull();
  });

  it("a support signal shows a banner that says only there is a reply, never any content, and opens that request", async () => {
    await open();
    await act(async () => handlers().onOpen());
    await act(async () => handlers().onSignal({ type: "SUPPORT", kind: "SUPPORT_REPLY", requestId: "Sr12abCD", ...({ body: "your address is 1 Main Street" } as object) } as EventSignal));
    expect(await screen.findByText("You have a reply from HandySG support")).toBeOnTheScreen();
    expect(screen.queryByText(/Main Street/)).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "You have a reply from HandySG support. Opens it." }));
    expect(await screen.findByText("support page")).toBeOnTheScreen();
    expect(screen).toHavePathname("/support/Sr12abCD");
  });

  it("a closed-request signal says it was closed, and an unknown kind shows nothing", async () => {
    await open();
    await act(async () => handlers().onOpen());
    await act(async () => handlers().onSignal({ type: "SUPPORT", kind: "SUPPORT_SOMETHING_NEW", requestId: "Sr12abCD" } as EventSignal));
    expect(screen.queryByTestId("event-banner")).toBeNull();
    await act(async () => handlers().onSignal({ type: "SUPPORT", kind: "SUPPORT_CLOSED", requestId: "Sr12abCD" } as EventSignal));
    expect(await screen.findByText("Your support request was closed")).toBeOnTheScreen();
  });

  it("a licence signal refreshes the notices and the applications, and shows a content-free banner", async () => {
    await open();
    await act(async () => handlers().onOpen());
    const apps = (jest.requireMock("@/api/handyman").handymanApi.applications as jest.Mock);
    const before = { ...counts(), apps: apps.mock.calls.length };
    await act(async () => handlers().onSignal({ type: "LICENCE", kind: "APPROVED", trade: "PLUMBER" }));
    expect(await screen.findByText("Licence approved")).toBeOnTheScreen();
    expect(screen.getByText("Plumber")).toBeOnTheScreen();
    await settle();
    expect(counts().notices).toBe(before.notices + 1);
    expect(apps.mock.calls.length).toBe(before.apps + 1);
    await fireEvent.press(screen.getByRole("button", { name: "Licence approved. Plumber. Opens it." }));
    expect(await screen.findByText("applications page")).toBeOnTheScreen();
    expect(screen).toHavePathname("/handyman");
  });

  it("a job signal doesn't refetch the applications", async () => {
    await open();
    await act(async () => handlers().onOpen());
    const apps = (jest.requireMock("@/api/handyman").handymanApi.applications as jest.Mock);
    const before = apps.mock.calls.length;
    await act(async () => handlers().onSignal(signal()));
    await settle();
    expect(apps.mock.calls.length).toBe(before);
  });
});
