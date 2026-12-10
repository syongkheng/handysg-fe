// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// Staff approve an application elsewhere: the Work tab has to turn up without a visit to Profile.
import { act, fireEvent, screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { AppState, type AppStateStatus } from "react-native";
import { handymanApi } from "@/api/handyman";
import { PENDING_POLL_MS } from "@/features/handyman/useIsApprovedHandyman";
import { approval, resetWork, signInHandyman } from "@/test/workSetup";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());
const applications = handymanApi.applications as jest.Mock;

let listeners: ((state: AppStateStatus) => void)[] = [];

beforeEach(async () => {
  await resetWork();
  await signInHandyman();
  listeners = [];
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, handler) => {
    listeners.push(handler as (state: AppStateStatus) => void);
    return { remove: () => (listeners = listeners.filter((l) => l !== handler)) } as never;
  });
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const advance = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
const workTab = () => screen.queryByRole("button", { name: "Work" });
const open = async () => {
  await renderRouter(appRoutes, { initialUrl: "/" });
  await advance(50);
};

describe("the Work tab after approval", () => {
  it("appears by itself while an application is pending", async () => {
    applications.mockResolvedValue([approval({ status: "PENDING" })]);
    await open();
    expect(workTab()).toBeNull();
    applications.mockResolvedValue([approval()]);
    await advance(PENDING_POLL_MS);
    expect(workTab()).toBeOnTheScreen();
    const calls = applications.mock.calls.length;
    await advance(PENDING_POLL_MS * 3);
    expect(applications).toHaveBeenCalledTimes(calls);
  });

  it("appears on changing tab", async () => {
    applications.mockResolvedValue([]);
    await open();
    applications.mockResolvedValue([approval()]);
    await fireEvent.press(screen.getByRole("button", { name: "Jobs" }));
    await advance(50);
    expect(workTab()).toBeOnTheScreen();
  });

  it("appears on coming back to the app", async () => {
    applications.mockResolvedValue([]);
    await open();
    applications.mockResolvedValue([approval()]);
    await act(async () => listeners.forEach((l) => l("active")));
    await advance(50);
    expect(workTab()).toBeOnTheScreen();
  });
});
