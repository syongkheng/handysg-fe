// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// The live stream through the real root layout: what a signal refreshes, and the banner it shows.
import { act, fireEvent, screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { Text } from "react-native";
import { jobsApi } from "@/api/jobs";
import { handymanJobsApi } from "@/api/handymanJobs";
import { notificationsApi } from "@/api/notifications";
import RootLayout from "@/app/_layout";
import { runEventStream, type EventSignal, type StreamHandlers } from "@/features/events/eventStream";
import { MyJobsProvider } from "@/features/jobs/MyJobsProvider";
import { useNotifications } from "@/features/notify/useNotifications";
import { HandymanJobsProvider } from "@/features/work/HandymanJobsProvider";
import { useAvailableCount } from "@/features/work/useAvailableCount";
import { resetWork, signInHandyman } from "@/test/workSetup";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn() } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());

const stream = runEventStream as jest.Mock;
const signal = (over: Partial<EventSignal> = {}): EventSignal => ({ type: "message", jobId: "Jb000001", kind: "MESSAGE", side: "CUSTOMER", by: "HANDYMAN", trade: "PLUMBER", ...over });

function Probe() {
  useNotifications();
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
  await resetWork();
  await signInHandyman();
  (jest.requireMock("@/api/handyman").handymanApi.applications as jest.Mock).mockResolvedValue([]);
  stream.mockClear();
  (notificationsApi.list as jest.Mock).mockClear();
});

async function open() {
  await renderRouter({ _layout: RootLayout, index: Screen, "job/[id]/messages": () => <Text>chat page</Text> }, { initialUrl: "/" });
  await screen.findByText("probe");
  await act(async () => {});
}

describe("the live stream in the app", () => {
  it("opens once signed in, and a (re)connect refreshes every shared list once", async () => {
    await open();
    expect(stream).toHaveBeenCalledTimes(1);
    expect(stream.mock.calls[0][0]).toBe("access-1");
    const before = counts();
    await act(async () => handlers().onOpen());
    const after = counts();
    expect(after.mine).toBeGreaterThan(before.mine);
    expect(after.work).toBeGreaterThan(before.work);
    expect(after.count).toBeGreaterThan(before.count);
    expect(after.notices).toBeGreaterThan(before.notices);
  });

  it("a signal refreshes the lists, the count and the unread number now", async () => {
    await open();
    await act(async () => handlers().onOpen());
    const before = counts();
    await act(async () => handlers().onSignal(signal({ kind: "ACCEPTED", type: "job" })));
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
});
