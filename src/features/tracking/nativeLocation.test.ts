import * as Location from "expo-location";
import { checkPermission, requestPermission, toFix } from "./nativeLocation";

const loc = Location as jest.Mocked<typeof Location>;
const answer = (granted: boolean, canAskAgain = true) => ({ granted, canAskAgain }) as never;

beforeEach(() => {
  jest.clearAllMocks();
  loc.hasServicesEnabledAsync.mockResolvedValue(true);
  loc.requestForegroundPermissionsAsync.mockResolvedValue(answer(true));
  loc.requestBackgroundPermissionsAsync.mockResolvedValue(answer(true));
  loc.getForegroundPermissionsAsync.mockResolvedValue(answer(true));
  loc.getBackgroundPermissionsAsync.mockResolvedValue(answer(true));
});

describe("requestPermission", () => {
  it("granted: foreground first, then background", async () => {
    await expect(requestPermission()).resolves.toEqual({ kind: "granted", mode: "background" });
    expect(loc.requestForegroundPermissionsAsync.mock.invocationCallOrder[0]).toBeLessThan(loc.requestBackgroundPermissionsAsync.mock.invocationCallOrder[0]);
  });
  it("foreground denied: never asks for background", async () => {
    loc.requestForegroundPermissionsAsync.mockResolvedValue(answer(false, false));
    await expect(requestPermission()).resolves.toEqual({ kind: "denied", canAskAgain: false });
    expect(loc.requestBackgroundPermissionsAsync).not.toHaveBeenCalled();
  });
  it("background denied: foreground only", async () => {
    loc.requestBackgroundPermissionsAsync.mockResolvedValue(answer(false));
    await expect(requestPermission()).resolves.toEqual({ kind: "granted", mode: "foreground" });
  });
  it("services off: asks nothing", async () => {
    loc.hasServicesEnabledAsync.mockResolvedValue(false);
    await expect(requestPermission()).resolves.toEqual({ kind: "services_off" });
    expect(loc.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  });
  it("a phone error is 'unavailable', not a crash", async () => {
    loc.requestForegroundPermissionsAsync.mockRejectedValue(new Error("boom"));
    await expect(requestPermission()).resolves.toEqual({ kind: "unavailable" });
  });
});

describe("checkPermission", () => {
  it("reports without asking", async () => {
    loc.getBackgroundPermissionsAsync.mockResolvedValue(answer(false));
    await expect(checkPermission()).resolves.toEqual({ kind: "granted", mode: "foreground" });
    loc.getForegroundPermissionsAsync.mockResolvedValue(answer(false));
    await expect(checkPermission()).resolves.toEqual({ kind: "denied", canAskAgain: true });
    expect(loc.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
    expect(loc.requestBackgroundPermissionsAsync).not.toHaveBeenCalled();
  });
});

describe("toFix", () => {
  const coords = { latitude: 1.3, longitude: 103.8, altitude: null, altitudeAccuracy: null, heading: null, speed: null };
  it("keeps position, accuracy and the phone's time", () => {
    expect(toFix({ coords: { ...coords, accuracy: 9 }, timestamp: 5 })).toEqual({ lat: 1.3, lng: 103.8, accuracyM: 9, timestamp: 5 });
  });
  it("makes an unknown or impossible accuracy something the server accepts", () => {
    expect(toFix({ coords: { ...coords, accuracy: null }, timestamp: 5 }).accuracyM).toBe(100);
    expect(toFix({ coords: { ...coords, accuracy: 0 }, timestamp: 5 }).accuracyM).toBe(100);
    expect(toFix({ coords: { ...coords, accuracy: 50_000 }, timestamp: 5 }).accuracyM).toBe(10_000);
  });
});
