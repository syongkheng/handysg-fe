// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// The same concept keeps the same slot for every role: Home, Jobs, the role's workspace, Wallet, Profile.
import { screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { authApi } from "@/api/auth";
import { handymanApi } from "@/api/handyman";
import { tokenStore } from "@/auth/tokenStore";
import { tokens } from "@/test/authApiMock";
import { resetWork, signInHandyman } from "@/test/workSetup";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());
jest.mock("@/api/admin", () => ({
  ...jest.requireActual("@/api/admin"),
  adminApi: { applications: jest.fn(() => Promise.resolve([])), application: jest.fn(), approve: jest.fn(), reject: jest.fn() },
}));

const TABS = /^(Home|Jobs|Work|Admin|Wallet|Profile)$/;
const order = () => screen.getAllByRole("button", { name: TABS }).map((b) => b.props.accessibilityLabel as string);

beforeEach(async () => {
  await resetWork();
  await tokenStore.clear();
});

describe("tab order", () => {
  it("is Home, Jobs, Wallet, Profile for a guest", async () => {
    await renderRouter(appRoutes, { initialUrl: "/" });
    await screen.findByRole("button", { name: "Profile" });
    expect(order()).toEqual(["Home", "Jobs", "Wallet", "Profile"]);
  });

  it("is Home, Jobs, Wallet, Profile for a customer", async () => {
    (handymanApi.applications as jest.Mock).mockResolvedValue([]);
    await tokenStore.set("refresh-1");
    (authApi.refresh as jest.Mock).mockResolvedValue(tokens());
    await renderRouter(appRoutes, { initialUrl: "/" });
    await screen.findByRole("button", { name: "Profile" });
    expect(order()).toEqual(["Home", "Jobs", "Wallet", "Profile"]);
  });

  it("puts Work third for an approved handyman, with Wallet and Profile last", async () => {
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/" });
    await screen.findByRole("button", { name: "Work" });
    expect(order()).toEqual(["Home", "Jobs", "Work", "Wallet", "Profile"]);
  });

  it("puts Admin third for an admin, with Wallet and Profile last", async () => {
    await tokenStore.set("refresh-1");
    (authApi.refresh as jest.Mock).mockResolvedValue(tokens({ user: { ...tokens().user, type: "ADMIN" } }));
    await renderRouter(appRoutes, { initialUrl: "/" });
    await screen.findByRole("button", { name: "Admin" });
    expect(order()).toEqual(["Home", "Jobs", "Admin", "Wallet", "Profile"]);
  });
});
