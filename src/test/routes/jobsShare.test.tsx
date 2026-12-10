// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// The shared jobs request: a quick second ask shares it, an explicit refresh never does, and no caller can abort another's.
import { act, fireEvent, screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { Pressable, Text } from "react-native";
import RootLayout from "@/app/_layout";
import { jobsApi } from "@/api/jobs";
import { MyJobsProvider, useMyJobs } from "@/features/jobs/MyJobsProvider";
import { customerJob } from "@/test/jobFixtures";
import { resetWork, signInHandyman } from "@/test/workSetup";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());
const list = jobsApi.list as jest.Mock;

function Probe() {
  const jobs = useMyJobs();
  return (
    <>
      <Text>{jobs.status === "done" ? `jobs:${jobs.jobs.map((j) => j.id).join(",")}` : jobs.status}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="refresh" onPress={() => void jobs.refreshNow()} />
      <Pressable accessibilityRole="button" accessibilityLabel="focus refresh" onPress={() => void jobs.refresh()} />
      <Pressable accessibilityRole="button" accessibilityLabel="reload" onPress={() => jobs.reload()} />
    </>
  );
}
const Screen = () => (
  <MyJobsProvider>
    <Probe />
  </MyJobsProvider>
);
const open = async () => {
  await renderRouter({ _layout: RootLayout, index: Screen }, { initialUrl: "/" });
  await act(async () => {});
};

beforeEach(async () => {
  await resetWork();
  await signInHandyman();
  (jest.requireMock("@/api/handyman").handymanApi.applications as jest.Mock).mockResolvedValue([]);
});

describe("the shared jobs request", () => {
  it("an explicit refresh asks again even right after a load, and shows the newer answer", async () => {
    list.mockResolvedValue([customerJob({ id: "Jb000001" })]);
    await open();
    expect(await screen.findByText("jobs:Jb000001")).toBeOnTheScreen();
    const before = list.mock.calls.length;
    list.mockResolvedValue([customerJob({ id: "Jb000002" })]);
    await fireEvent.press(screen.getByRole("button", { name: "refresh" }));
    await act(async () => {});
    expect(list.mock.calls.length).toBe(before + 1);
    expect(screen.getByText("jobs:Jb000002")).toBeOnTheScreen();
    list.mockResolvedValue([customerJob({ id: "Jb000003" })]);
    await fireEvent.press(screen.getByRole("button", { name: "reload" }));
    await act(async () => {});
    expect(list.mock.calls.length).toBe(before + 2);
  });

  it("a plain refresh while a request is on its way shares it", async () => {
    let release: (jobs: ReturnType<typeof customerJob>[]) => void = () => {};
    list.mockImplementation(() => new Promise((r) => (release = r)));
    await open();
    await fireEvent.press(screen.getByRole("button", { name: "focus refresh" }));
    await act(async () => {});
    expect(list).toHaveBeenCalledTimes(1);
    await act(async () => release([customerJob({ id: "Jb000001" })]));
    expect(await screen.findByText("jobs:Jb000001")).toBeOnTheScreen();
  });

  it("never hands one caller's abort signal to the shared request", async () => {
    list.mockResolvedValue([customerJob({ id: "Jb000001" })]);
    await open();
    await screen.findByText("jobs:Jb000001");
    expect(list.mock.calls.length).toBeGreaterThan(0);
    list.mock.calls.forEach((call) => expect(call[1]).toBeUndefined()); // no signal: nobody's abort can reach it
  });
});
