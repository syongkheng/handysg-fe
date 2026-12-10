// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// Help and safety: what it says, which contact channels show, and the two ways in.
import { fireEvent, screen } from "@testing-library/react-native";
import { Linking } from "react-native";
import { renderRouter } from "expo-router/testing-library";
import { handymanApi } from "@/api/handyman";
import { jobsApi } from "@/api/jobs";
import { support } from "@/config/support";
import { NO_CHANNEL } from "@/features/help/content";
import { customerJob } from "@/test/jobFixtures";
import { resetWork, signInHandyman } from "@/test/workSetup";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());
// All contact details start unset, as in a build with no EXPO_PUBLIC_SUPPORT_* keys.
jest.mock("@/config/support", () => ({ support: {} }));

const jobs = jobsApi as jest.Mocked<typeof jobsApi>;
const mutable = support as Record<string, string | undefined>;
let open: jest.SpyInstance;

beforeEach(async () => {
  await resetWork();
  await signInHandyman();
  (handymanApi.applications as jest.Mock).mockResolvedValue([]);
  jobs.list.mockResolvedValue([]);
  for (const k of Object.keys(mutable)) delete mutable[k];
  open = jest.spyOn(Linking, "openURL").mockResolvedValue();
});
afterEach(() => open.mockRestore());

describe("Help and safety page", () => {
  it("has the four sections, with real headings", async () => {
    await renderRouter(appRoutes, { initialUrl: "/help" });
    for (const name of ["Before the handyman arrives", "If something goes wrong", "Contact HandySG", "Frequently asked questions"]) {
      expect(await screen.findByRole("header", { name })).toBeOnTheScreen();
    }
    expect(screen.getByRole("header", { name: "Help and safety" })).toBeOnTheScreen();
    expect(screen.getByText(/you pay the handyman directly/)).toBeOnTheScreen();
    expect(screen.getAllByText(/Report a problem/).length).toBeGreaterThan(0);
  });

  it("makes no promise the app doesn't keep", async () => {
    await renderRouter(appRoutes, { initialUrl: "/help" });
    await screen.findByRole("header", { name: "Contact HandySG" });
    const text = JSON.stringify(screen.toJSON());
    expect(text).not.toMatch(/insur|guarantee|refund|deposit|held|S\$/i);
  });

  it("shows only in-app help when no channel is set", async () => {
    await renderRouter(appRoutes, { initialUrl: "/help" });
    expect(await screen.findByText(NO_CHANNEL)).toBeOnTheScreen();
    expect(screen.queryByRole("link", { name: /Email us|Call us|WhatsApp/ })).toBeNull();
  });

  it("shows only the channels that are set, and opens them", async () => {
    Object.assign(mutable, { email: "help@handysg.sg", whatsapp: "6561234567", hours: "Mon to Fri, 9am to 6pm" });
    await renderRouter(appRoutes, { initialUrl: "/help" });
    const email = await screen.findByRole("link", { name: "Email us, help@handysg.sg" });
    expect(screen.queryByRole("link", { name: /Call us/ })).toBeNull();
    expect(screen.queryByText(NO_CHANNEL)).toBeNull();
    expect(screen.getByText("Mon to Fri, 9am to 6pm")).toBeOnTheScreen();
    await fireEvent.press(email);
    expect(open).toHaveBeenCalledWith("mailto:help@handysg.sg");
    await fireEvent.press(screen.getByRole("link", { name: /WhatsApp/ }));
    expect(open).toHaveBeenCalledWith("https://wa.me/6561234567");
  });

  it("opens a phone number with spaces removed, and says so when a link can't open", async () => {
    Object.assign(mutable, { phone: "+65 6123 4567" });
    open.mockRejectedValue(new Error("no handler"));
    await renderRouter(appRoutes, { initialUrl: "/help" });
    await fireEvent.press(await screen.findByRole("link", { name: "Call us, +65 6123 4567" }));
    expect(open).toHaveBeenCalledWith("tel:+6561234567");
    expect(await screen.findByText(/Couldn’t open that on this device/)).toBeOnTheScreen();
  });

  it("answers questions in accordions: one open at a time, with their state said", async () => {
    await renderRouter(appRoutes, { initialUrl: "/help" });
    const quotes = await screen.findByRole("button", { name: "How do quotes work?" });
    expect(quotes).toBeCollapsed();
    expect(screen.queryByText(/Nothing starts until you approve a quote/)).toBeNull();
    await fireEvent.press(quotes);
    expect(screen.getByRole("button", { name: "How do quotes work?" })).toBeExpanded();
    expect(screen.getByText(/Nothing starts until you approve a quote/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "How do ratings work?" }));
    expect(screen.queryByText(/Nothing starts until you approve a quote/)).toBeNull();
    expect(screen.getByText(/only the average/)).toBeOnTheScreen();
  });
});

describe("ways in", () => {
  it("Profile: Help and safety, and Back returns to Profile", async () => {
    await renderRouter(appRoutes, { initialUrl: "/profile" });
    await fireEvent.press(await screen.findByRole("link", { name: "Help and safety" }));
    expect(await screen.findByRole("header", { name: "Before the handyman arrives" })).toBeOnTheScreen();
    expect(screen).toHavePathname("/help");
    await fireEvent.press(screen.getByRole("button", { name: "Back to Profile" }));
    expect(screen).toHavePathname("/profile");
  });

  it("job page: Need help with this job? opens it, and Back returns to the job", async () => {
    jobs.get.mockResolvedValue(customerJob({ status: "ACCEPTED" }));
    await renderRouter(appRoutes, { initialUrl: "/job/Jb12abCD" });
    await fireEvent.press(await screen.findByRole("button", { name: "Need help with this job?" }));
    expect(await screen.findByRole("header", { name: "If something goes wrong" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Back to Job details" }));
    expect(screen).toHavePathname("/job/Jb12abCD");
  });
});
