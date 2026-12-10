// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// The customer's "Where is X" card while the handyman is on the way.
import { act, screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { ApiError } from "@/api/ApiError";
import { jobsApi } from "@/api/jobs";
import { jobLocationApi, type TravelLocation } from "@/api/location";
import { LOCATION_BACKOFF_MS, LOCATION_POLL_MS } from "@/features/tracking/useTravelLocation";
import { customerJob } from "@/test/jobFixtures";
import { resetWork, signInHandyman } from "@/test/workSetup";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());
jest.mock("@/api/location", () => ({ jobLocationApi: { get: jest.fn() }, handymanLocationApi: { send: jest.fn() } }));
const jobs = jobsApi as jest.Mocked<typeof jobsApi>;
const where = jobLocationApi.get as jest.Mock;

const onTheWay = (over = {}) => customerJob({ status: "ACCEPTED", visitStatus: "ON_THE_WAY", visitStatusChangedAt: "2026-12-07T10:00:00+08:00", ...over });
const advance = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
const open = async (job = onTheWay(), answer?: TravelLocation | Error) => {
  jobs.get.mockResolvedValue(job);
  if (answer instanceof Error) where.mockRejectedValue(answer);
  else if (answer) where.mockResolvedValue(answer);
  await renderRouter(appRoutes, { initialUrl: "/job/Jb12abCD" });
  await advance(50);
};
const mapProps = () => JSON.parse(screen.getByTestId("live-map").props.accessibilityLabel);
const live: TravelLocation = { state: "LIVE", lat: 1.3521, lng: 103.8198, accuracyM: 12, ageSeconds: 3 };

beforeEach(async () => {
  await resetWork();
  await signInHandyman();
  where.mockReset();
  jobs.get.mockReset();
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

describe("where the handyman is", () => {
  it("LIVE: draws the marker and says how fresh it is", async () => {
    await open(onTheWay(), live);
    expect(screen.getByText("Where is Samuel Tan")).toBeOnTheScreen();
    expect(screen.getByText("Updated 3 seconds ago")).toBeOnTheScreen();
    expect(mapProps()).toEqual({ lat: 1.3521, lng: 103.8198, accuracyM: 12, stale: false });
    expect(screen.getByLabelText("Where is Samuel Tan. Updated 3 seconds ago.")).toBeOnTheScreen();
    // The estimate they gave is still shown as theirs.
    expect(screen.getByText("Samuel Tan is on the way")).toBeOnTheScreen();
  });

  it("hands a large accuracy to the map so it can draw the circle", async () => {
    await open(onTheWay(), { ...live, accuracyM: 80 });
    expect(mapProps().accuracyM).toBe(80);
  });

  it("STALE: the last position, greyed, with how long ago", async () => {
    await open(onTheWay(), { ...live, state: "STALE", ageSeconds: 40 });
    expect(mapProps().stale).toBe(true);
    expect(screen.getByText("Last seen 40 seconds ago")).toBeOnTheScreen();
    expect(screen.queryByText(/^Updated/)).toBeNull();
  });

  it("says minutes once it's been a while", async () => {
    await open(onTheWay(), { ...live, state: "STALE", ageSeconds: 100 });
    expect(screen.getByText("Last seen 1 minute ago")).toBeOnTheScreen();
  });

  it("LOST: no map, and says they're still on the way", async () => {
    await open(onTheWay(), { state: "LOST", ageSeconds: 200 });
    expect(screen.getByText("We’ve lost Samuel Tan’s location. They’re still on the way.")).toBeOnTheScreen();
    expect(screen.queryByTestId("live-map")).toBeNull();
  });

  it("LOST with nothing received yet: waiting", async () => {
    await open(onTheWay(), { state: "LOST" });
    expect(screen.getByText("Waiting for Samuel Tan’s location…")).toBeOnTheScreen();
    expect(screen.queryByTestId("live-map")).toBeNull();
  });

  it("NOT_SHARING: says so, calmly", async () => {
    await open(onTheWay(), { state: "NOT_SHARING" });
    expect(screen.getByText("Samuel Tan isn’t sharing their location right now.")).toBeOnTheScreen();
    expect(screen.queryByTestId("live-map")).toBeNull();
  });

  it("NONE: no card at all", async () => {
    await open(onTheWay(), { state: "NONE" });
    expect(screen.queryByText("Where is Samuel Tan")).toBeNull();
    expect(screen.queryByTestId("live-map")).toBeNull();
  });

  it("asks nothing once arrived, and the card is gone", async () => {
    await open(customerJob({ status: "CONFIRMED", visitStatus: "ARRIVED" }), live);
    expect(where).not.toHaveBeenCalled();
    expect(screen.getByText("Samuel Tan has arrived")).toBeOnTheScreen();
    expect(screen.queryByText("Where is Samuel Tan")).toBeNull();
  });

  it("asks nothing for a cancelled job", async () => {
    await open(customerJob({ status: "CANCELLED", visitStatus: "NONE" }), live);
    expect(where).not.toHaveBeenCalled();
  });

  it("asks again every few seconds, one request at a time, and the card goes when they arrive", async () => {
    await open(onTheWay(), live);
    expect(where).toHaveBeenCalledTimes(1);
    where.mockResolvedValue({ ...live, lat: 1.36, ageSeconds: 1 });
    await advance(LOCATION_POLL_MS);
    expect(where).toHaveBeenCalledTimes(2);
    expect(mapProps().lat).toBe(1.36);
    // The job moves on: the next job poll shows "arrived" and no more location requests are made.
    jobs.get.mockResolvedValue(customerJob({ status: "CONFIRMED", visitStatus: "ARRIVED" }));
    await advance(10_000);
    const calls = where.mock.calls.length;
    expect(screen.queryByText("Where is Samuel Tan")).toBeNull();
    await advance(LOCATION_POLL_MS * 3);
    expect(where).toHaveBeenCalledTimes(calls);
  });

  it("on 429, keeps the last answer and leaves the server alone for a while", async () => {
    await open(onTheWay(), live);
    where.mockRejectedValue(new ApiError(429, "too_many_requests", "Slow down."));
    await advance(LOCATION_POLL_MS);
    expect(where).toHaveBeenCalledTimes(2);
    expect(screen.getByText("Updated 3 seconds ago")).toBeOnTheScreen();
    await advance(LOCATION_POLL_MS * 2);
    expect(where).toHaveBeenCalledTimes(2);
    await advance(LOCATION_BACKOFF_MS);
    expect(where.mock.calls.length).toBeGreaterThan(2);
  });

  it("says plainly when it can't check", async () => {
    await open(onTheWay(), new ApiError(0, "network_error", "Offline."));
    expect(screen.getByText("We can’t check right now. We’ll keep trying while you’re on this page.")).toBeOnTheScreen();
  });
});
