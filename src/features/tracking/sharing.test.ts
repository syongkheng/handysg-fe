import * as Location from "expo-location";
import { ApiError } from "@/api/ApiError";
import { handymanLocationApi } from "@/api/location";
import { sharingStore } from "./sharingStore";
import { BACKOFF_MAX_MS, BACKOFF_START_MS, MAX_FIX_AGE_MS, declineSharing, getSharing, handleFixes, resetSharingForTests, startSharing, stopSharing } from "./sharing";
import { TRAVEL_TASK } from "./nativeLocation";
import { bindLiveSession } from "./trackingAuth";
import type { Fix } from "./types";

jest.mock("@/api/location", () => ({ handymanLocationApi: { send: jest.fn() } }));
const send = handymanLocationApi.send as jest.Mock;
const loc = Location as jest.Mocked<typeof Location>;

const NOW = new Date("2026-12-07T10:00:00.000Z").getTime();
const fix = (over: Partial<Fix> = {}): Fix => ({ lat: 1.3521, lng: 103.8198, accuracyM: 12, timestamp: NOW, ...over });
const err = (httpStatus: number, code = "x") => new ApiError(httpStatus, code, "message");

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW });
  jest.clearAllMocks();
  resetSharingForTests();
  await sharingStore.clear();
  bindLiveSession(() => "tok");
  send.mockReset();
  send.mockResolvedValue({ accepted: true });
  loc.hasStartedLocationUpdatesAsync.mockResolvedValue(true);
});
afterEach(() => {
  jest.useRealTimers();
  bindLiveSession(null);
});

describe("starting", () => {
  it("starts the background task with a 3 second interval and a plain notification, and remembers only the job", async () => {
    expect(await startSharing("Jb1", "background")).toBe(true);
    expect(loc.startLocationUpdatesAsync).toHaveBeenCalledWith(
      TRAVEL_TASK,
      expect.objectContaining({
        timeInterval: 3000,
        distanceInterval: 1,
        accuracy: Location.Accuracy.Balanced,
        foregroundService: expect.objectContaining({ notificationTitle: "HandySG is sharing your location" }),
      }),
    );
    expect(sharingStore.set).toHaveBeenCalledWith("Jb1");
    expect(getSharing()).toEqual({ jobId: "Jb1", mode: "background" });
  });

  it("foreground-only watches while the app is open instead", async () => {
    await startSharing("Jb1", "foreground");
    expect(loc.watchPositionAsync).toHaveBeenCalled();
    expect(loc.startLocationUpdatesAsync).not.toHaveBeenCalled();
    expect(getSharing().mode).toBe("foreground");
  });

  it("gives up cleanly if the phone won't start", async () => {
    loc.startLocationUpdatesAsync.mockRejectedValueOnce(new Error("no"));
    expect(await startSharing("Jb1", "background")).toBe(false);
    expect(getSharing().jobId).toBeNull();
    expect(sharingStore.clear).toHaveBeenCalled();
  });
});

describe("sending", () => {
  it("sends the newest reading of a batch, with the phone's time", async () => {
    await startSharing("Jb1", "background");
    await handleFixes([fix({ timestamp: NOW - 2000, lat: 1 }), fix({ timestamp: NOW - 500, lat: 2 })]);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith("Jb1", { sharing: true, lat: 2, lng: 103.8198, accuracyM: 12, recordedAt: new Date(NOW - 500).toISOString() }, "tok");
  });

  it("has one request in flight: a reading meanwhile is dropped, and the next is sent once it's done", async () => {
    await startSharing("Jb1", "background");
    let done!: (v: { accepted: boolean }) => void;
    send.mockReturnValueOnce(new Promise((r) => (done = r)));
    const first = handleFixes([fix()]);
    await handleFixes([fix({ timestamp: NOW + 1 })]);
    expect(send).toHaveBeenCalledTimes(1);
    done({ accepted: true });
    await first;
    await handleFixes([fix({ timestamp: NOW + 3000 })]);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("drops a reading that has grown old, instead of sending it late", async () => {
    await startSharing("Jb1", "background");
    await handleFixes([fix({ timestamp: NOW - MAX_FIX_AGE_MS - 1 })]);
    expect(send).not.toHaveBeenCalled();
  });

  it("carries on when the server ignored one ({ accepted: false })", async () => {
    await startSharing("Jb1", "background");
    send.mockResolvedValueOnce({ accepted: false });
    await handleFixes([fix()]);
    await handleFixes([fix({ timestamp: NOW + 3000 })]);
    expect(send).toHaveBeenCalledTimes(2);
    expect(getSharing().jobId).toBe("Jb1");
  });

  it("drops a reading when offline, and keeps going; nothing is queued", async () => {
    await startSharing("Jb1", "background");
    send.mockRejectedValueOnce(err(0, "network_error"));
    await handleFixes([fix()]);
    await handleFixes([fix({ timestamp: NOW + 3000 })]);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[1][1].recordedAt).toBe(new Date(NOW + 3000).toISOString());
    expect(getSharing().jobId).toBe("Jb1");
  });

  it("backs off on 429, longer each time, up to a limit, and resets after a success", async () => {
    await startSharing("Jb1", "background");
    send.mockRejectedValue(err(429, "too_many_requests"));
    await handleFixes([fix()]);
    expect(send).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(BACKOFF_START_MS - 1);
    await handleFixes([fix({ timestamp: Date.now() })]);
    expect(send).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(1);
    await handleFixes([fix({ timestamp: Date.now() })]);
    expect(send).toHaveBeenCalledTimes(2); // refused again: now twice as long
    jest.advanceTimersByTime(BACKOFF_START_MS * 2 - 1);
    await handleFixes([fix({ timestamp: Date.now() })]);
    expect(send).toHaveBeenCalledTimes(2);
    jest.advanceTimersByTime(1);
    send.mockResolvedValue({ accepted: true });
    await handleFixes([fix({ timestamp: Date.now() })]);
    expect(send).toHaveBeenCalledTimes(3);
    await handleFixes([fix({ timestamp: Date.now() })]);
    expect(send).toHaveBeenCalledTimes(4); // no wait left
    expect(BACKOFF_MAX_MS).toBeGreaterThan(BACKOFF_START_MS);
  });

  it("stops for good on 409 job_state_changed", async () => {
    await startSharing("Jb1", "background");
    send.mockRejectedValueOnce(err(409, "job_state_changed"));
    await handleFixes([fix()]);
    expect(loc.stopLocationUpdatesAsync).toHaveBeenCalledWith(TRAVEL_TASK);
    expect(getSharing().jobId).toBeNull();
    expect(sharingStore.clear).toHaveBeenCalled();
    await handleFixes([fix({ timestamp: NOW + 3000 })]);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it.each([403, 404])("stops on %s", async (status) => {
    await startSharing("Jb1", "background");
    send.mockRejectedValueOnce(err(status));
    await handleFixes([fix()]);
    expect(getSharing().jobId).toBeNull();
  });

  it("stops without sending when there is no session", async () => {
    await startSharing("Jb1", "background");
    bindLiveSession(() => null);
    await handleFixes([fix()]);
    expect(send).not.toHaveBeenCalled();
    expect(getSharing().jobId).toBeNull();
  });

  it("waits and tries again if the session couldn't be renewed just now (401)", async () => {
    await startSharing("Jb1", "background");
    send.mockRejectedValueOnce(err(401));
    await handleFixes([fix()]);
    expect(getSharing().jobId).toBe("Jb1");
    await handleFixes([fix({ timestamp: NOW + 1 })]);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("an answer that arrives after stopping changes nothing", async () => {
    await startSharing("Jb1", "background");
    let fail!: (e: unknown) => void;
    send.mockReturnValueOnce(new Promise((_r, rej) => (fail = rej)));
    const pending = handleFixes([fix()]);
    await jest.advanceTimersByTimeAsync(0);
    expect(send).toHaveBeenCalledTimes(1);
    await stopSharing("manual");
    await startSharing("Jb2", "background");
    fail(err(409));
    await pending;
    expect(getSharing().jobId).toBe("Jb2");
  });

  it("is never given a coordinate in a log", async () => {
    const spies = (["log", "warn", "error", "info", "debug"] as const).map((m) => jest.spyOn(console, m).mockImplementation(() => {}));
    await startSharing("Jb1", "background");
    send.mockRejectedValueOnce(err(409));
    await handleFixes([fix()]);
    spies.forEach((s) => expect(JSON.stringify(s.mock.calls)).not.toMatch(/1\.3521|103\.8198/));
    spies.forEach((s) => s.mockRestore());
  });
});

describe("resuming after the system restarted the app", () => {
  it("carries on with the saved job", async () => {
    await sharingStore.set("Jb9");
    await handleFixes([fix()]);
    expect(send).toHaveBeenCalledWith("Jb9", expect.objectContaining({ sharing: true }), "tok");
  });

  it("with nothing saved, stops the task quietly and sends nothing", async () => {
    await handleFixes([fix()]);
    expect(send).not.toHaveBeenCalled();
    expect(loc.stopLocationUpdatesAsync).toHaveBeenCalled();
  });
});

describe("declining", () => {
  it("tells the customer you aren't sharing", async () => {
    await declineSharing("Jb1");
    expect(send).toHaveBeenCalledWith("Jb1", { sharing: false }, "tok");
  });
  it("never throws", async () => {
    send.mockRejectedValueOnce(err(409));
    await expect(declineSharing("Jb1")).resolves.toBeUndefined();
  });
});
