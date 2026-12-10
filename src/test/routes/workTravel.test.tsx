// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// The handyman setting off: asking to share their location, and what happens when they say no.
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import * as Location from "expo-location";
import { Linking } from "react-native";
import { ApiError } from "@/api/ApiError";
import { handymanJobsApi, type HandymanJob } from "@/api/handymanJobs";
import { handymanLocationApi } from "@/api/location";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { TRAVEL_TASK } from "@/features/tracking/nativeLocation";
import { handymanJob } from "@/test/jobFixtures";
import { resetWork, signInHandyman } from "@/test/workSetup";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());
jest.mock("@/api/location", () => ({ jobLocationApi: { get: jest.fn() }, handymanLocationApi: { send: jest.fn() } }));
const work = handymanJobsApi as jest.Mocked<typeof handymanJobsApi>;
const loc = Location as jest.Mocked<typeof Location>;
const send = handymanLocationApi.send as jest.Mock;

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
const travelling = (over: Partial<HandymanJob> = {}) => handymanJob({ visitStatus: "ON_THE_WAY", actions: ["ARRIVED"], ...over });
const setOff = async () => {
  await open(handymanJob({ actions: ["ON_THE_WAY"] }));
  await press("I’m on my way");
  await confirm("Yes, I’m on my way");
};

beforeEach(async () => {
  await resetWork();
  await signInHandyman();
  send.mockReset();
  send.mockResolvedValue({ accepted: true });
  loc.hasServicesEnabledAsync.mockResolvedValue(true);
  loc.requestForegroundPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true } as never);
  loc.requestBackgroundPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true } as never);
  loc.getForegroundPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true } as never);
  loc.getBackgroundPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true } as never);
  loc.hasStartedLocationUpdatesAsync.mockResolvedValue(false);
  work.onTheWay.mockResolvedValue(travelling());
});

describe("before setting off", () => {
  it("says plainly that the customer will see where they are, in the background too, and that they may say no", async () => {
    await open(handymanJob({ actions: ["ON_THE_WAY"] }));
    await press("I’m on my way");
    expect(screen.getByText(/They’ll also see where you are on a map until you arrive, even when your screen is off\./)).toBeOnTheScreen();
    expect(screen.getByText(/You can say no and still set off\./)).toBeOnTheScreen();
    expect(loc.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
    expect(work.onTheWay).not.toHaveBeenCalled();
  });
});

describe("everything allowed", () => {
  it("asks foreground then background, sets off, then starts sharing in the background", async () => {
    await setOff();
    expect(await screen.findByText("Sharing your location")).toBeOnTheScreen();
    expect(loc.requestForegroundPermissionsAsync.mock.invocationCallOrder[0]).toBeLessThan(loc.requestBackgroundPermissionsAsync.mock.invocationCallOrder[0]);
    expect(work.onTheWay.mock.invocationCallOrder[0]).toBeLessThan(loc.startLocationUpdatesAsync.mock.invocationCallOrder[0]);
    expect(loc.startLocationUpdatesAsync).toHaveBeenCalledWith(TRAVEL_TASK, expect.objectContaining({ timeInterval: 3000 }));
    expect(send).not.toHaveBeenCalled();
  });

  it("stops when they arrive", async () => {
    await setOff();
    await screen.findByText("Sharing your location");
    loc.hasStartedLocationUpdatesAsync.mockResolvedValue(true);
    work.arrived.mockResolvedValue(travelling({ visitStatus: "ARRIVED", actions: ["START"] }));
    await press("I’ve arrived");
    await confirm("Yes, I’ve arrived");
    await waitFor(() => expect(loc.stopLocationUpdatesAsync).toHaveBeenCalledWith(TRAVEL_TASK));
    expect(screen.queryByText("Sharing your location")).toBeNull();
  });

  it("does not start if the set-off fails", async () => {
    work.onTheWay.mockRejectedValue(new ApiError(409, "job_state_changed", "That job has moved on."));
    work.get.mockResolvedValue(handymanJob({ actions: ["ON_THE_WAY"] }));
    await setOff();
    expect(await screen.findByText("Couldn’t tell the customer")).toBeOnTheScreen();
    expect(loc.startLocationUpdatesAsync).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });
});

describe("saying no", () => {
  it("denied: still sets off, tells the customer they aren't sharing, and offers to ask again", async () => {
    loc.requestForegroundPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true } as never);
    await setOff();
    expect(await screen.findByText("Your customer can’t see where you are")).toBeOnTheScreen();
    expect(work.onTheWay).toHaveBeenCalled();
    expect(send).toHaveBeenCalledWith("Jb12abCD", { sharing: false }, "access-1");
    expect(loc.startLocationUpdatesAsync).not.toHaveBeenCalled();
    expect(loc.requestBackgroundPermissionsAsync).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Share my location" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "I’ve arrived" })).toBeOnTheScreen();
  });

  it("can then share after all", async () => {
    loc.requestForegroundPermissionsAsync.mockResolvedValueOnce({ granted: false, canAskAgain: true } as never);
    await setOff();
    await screen.findByText("Your customer can’t see where you are");
    await press("Share my location");
    expect(await screen.findByText("Sharing your location")).toBeOnTheScreen();
    expect(loc.startLocationUpdatesAsync).toHaveBeenCalled();
  });

  it("denied for good: points to the phone's settings", async () => {
    const openSettings = jest.spyOn(Linking, "openSettings").mockResolvedValue();
    loc.requestForegroundPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: false } as never);
    await setOff();
    await screen.findByText("Your customer can’t see where you are");
    expect(screen.queryByRole("button", { name: "Share my location" })).toBeNull();
    await press("Open settings");
    expect(openSettings).toHaveBeenCalled();
    openSettings.mockRestore();
  });

  it("background refused: shares only while the app is open, and says how to change that", async () => {
    loc.requestBackgroundPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: false } as never);
    await setOff();
    expect(await screen.findByText("Sharing only while HandySG is open")).toBeOnTheScreen();
    expect(loc.watchPositionAsync).toHaveBeenCalled();
    expect(loc.startLocationUpdatesAsync).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Open settings" })).toBeOnTheScreen();
  });

  it("location switched off on the phone: still sets off, and says so", async () => {
    loc.hasServicesEnabledAsync.mockResolvedValue(false);
    await setOff();
    expect(await screen.findByText(/Location is switched off on your phone/)).toBeOnTheScreen();
    expect(loc.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
    expect(send).toHaveBeenCalledWith("Jb12abCD", { sharing: false }, "access-1");
    expect(screen.getByRole("button", { name: "Open settings" })).toBeOnTheScreen();
  });

  it("the phone won't start sharing: says so, and tells the customer", async () => {
    loc.startLocationUpdatesAsync.mockRejectedValueOnce(new Error("no"));
    await setOff();
    expect(await screen.findByText(/We couldn’t start sharing your location/)).toBeOnTheScreen();
    expect(send).toHaveBeenCalledWith("Jb12abCD", { sharing: false }, "access-1");
  });
});

describe("opening a trip already under way", () => {
  it("carries on sharing without asking when it's already allowed", async () => {
    await open(travelling());
    expect(await screen.findByText("Sharing your location")).toBeOnTheScreen();
    expect(loc.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
    expect(loc.startLocationUpdatesAsync).toHaveBeenCalled();
  });

  it("with it not allowed, says so without asking", async () => {
    loc.getForegroundPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true } as never);
    await open(travelling());
    expect(await screen.findByText("Your customer can’t see where you are")).toBeOnTheScreen();
    expect(loc.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it("says nothing when the job isn't on the way", async () => {
    await open(handymanJob({ actions: ["ON_THE_WAY"] }));
    expect(screen.queryByText("Sharing your location")).toBeNull();
    expect(screen.queryByText("Your customer can’t see where you are")).toBeNull();
    expect(loc.getForegroundPermissionsAsync).not.toHaveBeenCalled();
  });
});
