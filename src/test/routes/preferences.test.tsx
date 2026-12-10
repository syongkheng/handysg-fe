// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// Standby and preferred districts, reached from the Work tab.
import { fireEvent, screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { ApiError } from "@/api/ApiError";
import { handymanJobsApi } from "@/api/handymanJobs";
import { preferencesApi, type HandymanPreferences } from "@/api/preferences";
import { availableJob } from "@/test/jobFixtures";
import { resetWork, signInHandyman } from "@/test/workSetup";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());
const preferences = preferencesApi as jest.Mocked<typeof preferencesApi>;
const work = handymanJobsApi as jest.Mocked<typeof handymanJobsApi>;

const PREFS: HandymanPreferences = {
  onStandby: false,
  districts: [],
  allDistricts: [
    { district: 1, area: "Raffles Place / Marina", sectors: ["01", "02"] },
    { district: 20, area: "Ang Mo Kio", sectors: ["56", "57"] },
  ],
  alertEmailMinutes: 15,
};
const box = (name: string | RegExp) => screen.getByRole("checkbox", { name });
const save = () => screen.getByRole("button", { name: "Save" });

beforeEach(async () => {
  await resetWork();
  await signInHandyman();
  preferences.get.mockReset().mockResolvedValue(PREFS);
  preferences.save.mockReset();
});

it("is reached from the Work tab, which says how it stands and marks jobs in a preferred area", async () => {
  preferences.get.mockResolvedValue({ ...PREFS, onStandby: true, districts: [20] });
  work.available.mockResolvedValue({ approvedTrades: ["PLUMBER"], jobs: [availableJob({ preferred: true })] });
  await renderRouter(appRoutes, { initialUrl: "/work" });
  expect(await screen.findByText("Your area")).toBeOnTheScreen();
  await fireEvent.press(await screen.findByRole("link", { name: "Standby and areas. Standby on · 1 preferred district" }));
  expect(screen).toHavePathname("/work/preferences");
});

it("says what standby does, and saves only once something changed", async () => {
  preferences.save.mockResolvedValue({ ...PREFS, onStandby: true, districts: [20] });
  await renderRouter(appRoutes, { initialUrl: "/work/preferences" });
  expect(await screen.findByText("HandySG emails you when an urgent job in your approved trades opens, in your preferred districts (all districts if none chosen).")).toBeOnTheScreen();
  expect(screen.getByText("At most one such email every 15 minutes. It isn’t guaranteed, and the email names only the trade. There’s no standby fee or rate.")).toBeOnTheScreen();
  expect(save()).toBeDisabled();
  await fireEvent.press(box("Email me about urgent jobs"));
  await fireEvent.press(box(/District 20 · Ang Mo Kio/));
  expect(screen.getByText("Not saved yet.")).toBeOnTheScreen();
  await fireEvent.press(save());
  expect(preferences.save).toHaveBeenCalledWith({ onStandby: true, districts: [20] }, "access-1");
  expect(await screen.findByText("Saved.")).toBeOnTheScreen();
  expect(save()).toBeDisabled();
});

it("keeps what was chosen when saving fails", async () => {
  preferences.save.mockRejectedValue(new ApiError(0, "network_error", "Can't reach HandySG. Check your connection and try again."));
  await renderRouter(appRoutes, { initialUrl: "/work/preferences" });
  await fireEvent.press(await screen.findByRole("checkbox", { name: /District 1 · Raffles Place \/ Marina/ }));
  await fireEvent.press(save());
  expect(await screen.findByText("Couldn’t save")).toBeOnTheScreen();
  expect(box(/District 1 · Raffles Place \/ Marina/)).toBeChecked();
  await fireEvent.press(screen.getByRole("button", { name: "Clear all" }));
  expect(box(/District 1 · Raffles Place \/ Marina/)).not.toBeChecked();
});

it("offers Try again when it can't load", async () => {
  preferences.get.mockRejectedValueOnce(new ApiError(0, "network_error", "Can't reach HandySG. Check your connection and try again."));
  await renderRouter(appRoutes, { initialUrl: "/work/preferences" });
  await fireEvent.press(await screen.findByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("checkbox", { name: "Email me about urgent jobs" })).toBeOnTheScreen();
});
