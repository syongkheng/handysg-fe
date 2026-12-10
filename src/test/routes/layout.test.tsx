// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
import { fireEvent, screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { getConnectivity } from "@/api/connectivity";
import { appRoutes } from "./routes";

// Profile loads the handyman applications.
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(() => Promise.resolve([])), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
const getConnectivityMock = getConnectivity as jest.MockedFunction<typeof getConnectivity>;

describe("App routes", () => {
  beforeEach(() => {
    getConnectivityMock.mockReset();
    getConnectivityMock.mockResolvedValue({ status: "ok", color: "绿", timestamp: "t" });
  });

  it("has the four tabs", async () => {
    await renderRouter(appRoutes, { initialUrl: "/" });
    for (const tab of ["Home", "Jobs", "Wallet", "Profile"]) {
      expect(await screen.findByRole("button", { name: tab })).toBeOnTheScreen();
    }
  });

  it.each([
    ["/jobs", "Jobs", "Log in to see your jobs and quotes."],
    ["/wallet", "Wallet", "Log in to see your wallet."],
    ["/profile", "Profile", "Log in to manage your account and addresses."],
  ])("%s shows a guest a log-in prompt instead of personal data", async (url, title, prompt) => {
    await renderRouter(appRoutes, { initialUrl: url });
    expect(await screen.findByRole("header", { name: title })).toBeOnTheScreen();
    expect(screen.getByText(prompt)).toBeOnTheScreen();
  });

  it("shows Appearance and the version on Profile, but not the API status", async () => {
    await renderRouter(appRoutes, { initialUrl: "/profile" });
    expect(await screen.findByRole("header", { name: "Appearance and language" })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Privacy" })).toBeOnTheScreen();
    expect(screen.getByText("Theme")).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "Language, English" })).toBeOnTheScreen();
    // A line between the rows of each section: Theme | Language, Terms | Privacy policy | Data Usage Guide.
    expect(screen.getAllByTestId("settings-divider")).toHaveLength(3);
    expect(screen.getByText(/^Version /)).toBeOnTheScreen();
    expect(screen.queryByText("API connection")).toBeNull();
    expect(getConnectivityMock).not.toHaveBeenCalled();
  });

  it("opens the Data Usage Guide from Profile, links on to the privacy policy, and comes back", async () => {
    await renderRouter(appRoutes, { initialUrl: "/profile" });
    await fireEvent.press(await screen.findByRole("link", { name: "Data Usage Guide" }));
    expect(screen).toHavePathname("/data-usage");
    expect(await screen.findByRole("header", { name: "Who sees your address" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: "Read the privacy policy" }));
    expect(screen).toHavePathname("/privacy");
    await fireEvent.press(await screen.findByRole("button", { name: "Back to Data Usage Guide" }));
    expect(screen).toHavePathname("/data-usage");
    await fireEvent.press(await screen.findByRole("button", { name: "Back to Profile" }));
    expect(screen).toHavePathname("/profile");
  });

  it.each(["/data-usage", "/privacy"])("covers photos, ratings, new times, standby and licence expiry on %s", async (url) => {
    await renderRouter(appRoutes, { initialUrl: url });
    for (const name of ["Job photos", "Ratings", "Changing the time", "Standby and preferred districts"]) expect(await screen.findByRole("header", { name })).toBeOnTheScreen();
    expect(screen.getByText(/we remove its location and other hidden data; whatever is visible in the picture stays/)).toBeOnTheScreen();
    expect(screen.getByText(/A rating can’t be changed or removed/)).toBeOnTheScreen();
    expect(screen.getByText(/record the date it expires/)).toBeOnTheScreen();
  });

  it("says in the Data Usage Guide only what is true today, including what applicants give", async () => {
    await renderRouter(appRoutes, { initialUrl: "/data-usage" });
    expect(
      await screen.findByText(
        "Your username, email and password, your date of birth, the addresses you save, and the details and any photos you add to a job. As a job goes on we also collect quotes, notes, messages, proposed new times, problem reports, reasons for cancelling or giving up a job, star ratings, and a record of who did what and when. If you apply to be a handyman, we also collect your full name, the trades you apply for and, for plumbers and electricians, your licence numbers, copies of your licences and the date each approved licence expires. Handymen can also turn on standby and pick preferred postal districts, which we store. While a handyman is on the way to a job, we also receive where their phone is (see Live location).",
      ),
    ).toBeOnTheScreen();
    expect(screen.getByText(/The handyman who accepts sees your address, unit number, full description and username until they mark the job done/)).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "What customers see about a handyman" })).toBeOnTheScreen();
    expect(screen.getByText(/HandySG doesn’t take payment in the app yet/)).toBeOnTheScreen();
    expect(
      screen.getByText("Your addresses, date of birth, full name, messages, what you write in problem reports and a handyman’s live position are encrypted. Your password is stored only as a one-way hash. Licence documents and job photos are kept in private storage and shown through short-lived links to those allowed to see them. A copy of your data includes your own as email attachments."),
    ).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Who sees your handyman application" })).toBeOnTheScreen();
    expect(
      screen.getByText("HandySG staff who review handyman applications can see your username, email, trade, full name, licence number and licence file. For plumbers and electricians, they confirm that your name matches your licence before approving, and record the date it expires. After that date you can’t take or start new work in that trade until you’re approved again, and jobs you haven’t started go back to other handymen. What they view and decide is recorded."),
    ).toBeOnTheScreen();
    for (const name of ["Messages", "Problem reports", "What HandySG staff can see and do", "Updates about your jobs", "Live location"]) expect(screen.getByRole("header", { name })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Where it is kept" })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Your choices" })).toBeOnTheScreen();
    expect(screen.queryByRole("header", { name: "Contacting your handyman" })).toBeNull();
    expect(screen.queryByText(/chat|masked call|escrow|wallet/i)).toBeNull();
  });

  it("opens the Language page from Profile following the phone", async () => {
    await renderRouter(appRoutes, { initialUrl: "/profile" });
    await fireEvent.press(await screen.findByRole("link", { name: "Language, English" }));
    expect(screen).toHavePathname("/language");
    expect(await screen.findByRole("radio", { name: "Same as my phone", checked: true })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Back to Profile" }));
    expect(screen).toHavePathname("/profile");
  });

  it("opens the privacy policy from Profile and comes back", async () => {
    await renderRouter(appRoutes, { initialUrl: "/profile" });
    await fireEvent.press(await screen.findByRole("link", { name: "Privacy policy" }));
    expect(screen).toHavePathname("/privacy");
    expect(await screen.findByRole("header", { name: "Privacy policy" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Back to Profile" }));
    expect(screen).toHavePathname("/profile");
  });

  it("opens the interim Terms from Profile, with the age rule, and comes back", async () => {
    await renderRouter(appRoutes, { initialUrl: "/profile" });
    await fireEvent.press(await screen.findByRole("link", { name: "Terms and Conditions" }));
    expect(screen).toHavePathname("/terms");
    expect(await screen.findByRole("header", { name: "Who can use HandySG" })).toBeOnTheScreen();
    expect(screen.getByText(/at least 18 years old/)).toBeOnTheScreen();
    expect(screen.getByText(/interim version.*HandySG operates this app. Contact details: to be confirmed/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Back to Profile" }));
    expect(screen).toHavePathname("/profile");
  });

  it("opens the hidden Diagnostics page after 7 quick taps on the version", async () => {
    await renderRouter(appRoutes, { initialUrl: "/profile" });
    const version = await screen.findByText(/^Version /);
    for (let i = 0; i < 6; i++) await fireEvent.press(version);
    expect(screen).toHavePathname("/profile");
    await fireEvent.press(version);
    expect(screen).toHavePathname("/diagnostics");
    expect(await screen.findByText("Connected")).toBeOnTheScreen();
    expect(screen.getByText("Development")).toBeOnTheScreen();
  });

  it("draws our own app bar on Diagnostics, whose back button returns to Profile", async () => {
    await renderRouter(appRoutes, { initialUrl: "/profile" });
    const version = await screen.findByText(/^Version /);
    for (let i = 0; i < 7; i++) await fireEvent.press(version);
    expect(await screen.findByRole("header", { name: "Diagnostics" })).toBeOnTheScreen();
    expect(screen.queryByText("(tabs)")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Back to Profile" }));
    expect(screen).toHavePathname("/profile");
  });

  it("falls back to Profile when Diagnostics is opened directly with no history", async () => {
    await renderRouter(appRoutes, { initialUrl: "/diagnostics" });
    await fireEvent.press(await screen.findByRole("button", { name: "Back to Profile" }));
    expect(screen).toHavePathname("/profile");
  });

  it("switches tabs from the tab bar", async () => {
    await renderRouter(appRoutes, { initialUrl: "/" });
    await fireEvent.press(await screen.findByRole("button", { name: "Wallet" }));
    expect(await screen.findByRole("header", { name: "Wallet" })).toBeOnTheScreen();
    expect(screen).toHavePathname("/wallet");
  });

  it("shows the not-found screen with a link home for an unknown path", async () => {
    await renderRouter(appRoutes, { initialUrl: "/nope" });
    expect(await screen.findByText("This page doesn't exist.")).toBeOnTheScreen();
    expect(screen.getByText("Go to the home screen")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Back" }));
    expect(screen).toHavePathname("/");
  });
});
