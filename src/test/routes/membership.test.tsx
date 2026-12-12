// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// Membership tiers (flag `membership.enabled`): the cards on Profile and Wallet, the page, the notices, and the flag-off silence.
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { ApiError } from "@/api/ApiError";
import { TIERS, membershipApi, type Membership, type MembershipSide } from "@/api/membership";
import { forgetMembership } from "@/features/membership/useMembership";
import { resetLanguage, setLanguage } from "@/i18n";
import { resetWork, signInHandyman } from "@/test/workSetup";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(), summary: jest.fn() } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());
const api = membershipApi as jest.Mocked<typeof membershipApi>;

const side = (over: Partial<MembershipSide> = {}): MembershipSide => ({
  role: "CUSTOMER",
  tier: "SILVER",
  since: "2026-10-01T09:00:00+08:00",
  jobsCounted: 3,
  windowDays: 365,
  next: { tier: "GOLD", jobsNeeded: 2 },
  dropsTo: null,
  dropsOn: null,
  plannedBenefits: { active: false, status: "PLANNED" },
  ...over,
});
const handymanSide = (over: Partial<MembershipSide> = {}) =>
  side({ role: "HANDYMAN", tier: "GOLD", jobsCounted: 12, next: { tier: "PLATINUM", jobsNeeded: 3 }, plannedBenefits: { active: false, status: "PLANNED", commissionPercent: 3 }, ...over });
const both: Membership = { customer: side(), handyman: handymanSide() };

beforeEach(async () => {
  await resetWork();
  forgetMembership();
  Object.values(api).forEach((f) => (f as jest.Mock).mockReset());
  api.get.mockResolvedValue(both);
  api.notices.mockResolvedValue({ unread: 0, items: [] });
  api.markRead.mockResolvedValue({ unread: 0 });
  api.recap.mockResolvedValue(null);
  (jest.requireMock("@/api/handyman").handymanApi.earnings as jest.Mock).mockResolvedValue({ currency: "SGD", thisWeekCents: 0, thisMonthCents: 0, allTimeCents: 0, jobsThisWeek: 0, jobsThisMonth: 0, jobsTotal: 0, items: [] });
});
afterEach(() => resetLanguage());

describe("Profile's Membership card", () => {
  it("shows the customer tier in words and opens the page", async () => {
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/profile" });
    const card = await screen.findByRole("link", { name: "Membership, As a customer: Silver, level 2 of 5. Opens membership." });
    expect(screen.getByText("Level 2 of 5")).toBeOnTheScreen();
    // A person with both roles sees only the customer card here; the handyman one is on Wallet.
    expect(screen.queryByRole("link", { name: /As a handyman/ })).toBeNull();
    await fireEvent.press(card);
    expect(screen).toHavePathname("/membership");
  });

  it("plays the shimmer on an emblem tap without opening the page, while the rest of the card still does", async () => {
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/profile" });
    const card = await screen.findByRole("link", { name: "Membership, As a customer: Silver, level 2 of 5. Opens membership." });
    await fireEvent.press(screen.getByTestId("emblem-tap", { includeHiddenElements: true }));
    expect(screen).not.toHavePathname("/membership");
    await fireEvent.press(card);
    expect(screen).toHavePathname("/membership");
  });

  it.each([
    ["off (null)", () => api.get.mockResolvedValue(null)],
    ["an older server (404)", () => api.get.mockRejectedValue(new ApiError(404, "not_found", "Not found"))],
    ["unreachable", () => api.get.mockRejectedValue(new ApiError(0, "network_error", "Offline"))],
  ])("has no card when membership is %s", async (_name, arrange) => {
    arrange();
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/profile" });
    await screen.findByText("Appearance and language");
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    expect(screen.queryByText("Membership")).toBeNull();
  });
});

describe("Wallet's Membership card", () => {
  it("shows the handyman tier above the earnings", async () => {
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/wallet" });
    expect(await screen.findByRole("link", { name: "Membership, As a handyman: Principal Handyman, level 3 of 5. Opens membership." })).toBeOnTheScreen();
    expect(await screen.findByText("Quoted earnings")).toBeOnTheScreen();
    expect(screen.getByText("Principal Handyman").props.numberOfLines).toBe(2);
  });

  it("has no card without a handyman profile", async () => {
    api.get.mockResolvedValue({ customer: side(), handyman: null });
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/wallet" });
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    expect(screen.queryByRole("link", { name: /Membership/ })).toBeNull();
  });
});

describe("Home's membership strip", () => {
  it("shows the customer level in one line and opens the page", async () => {
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/" });
    const strip = await screen.findByRole("link", { name: "Membership: Silver · 2 more jobs to Gold. Opens membership." });
    await fireEvent.press(strip);
    expect(screen).toHavePathname("/membership");
  });

  it.each([
    ["off", () => api.get.mockResolvedValue(null)],
    ["failing", () => api.get.mockRejectedValue(new ApiError(500, "server_error", "Oops"))],
    ["without a customer level", () => api.get.mockResolvedValue({ customer: null, handyman: handymanSide() })],
  ])("is not there when membership is %s", async (_n, arrange) => {
    arrange();
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/" });
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    expect(screen.queryByRole("link", { name: /Membership/ })).toBeNull();
  });
});

describe("Membership page", () => {
  it("sends a customer to book and a handyman to open jobs", async () => {
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/membership" });
    await fireEvent.press((await screen.findAllByRole("button", { name: "See open jobs" }))[0]);
    expect(screen).toHavePathname("/work");
  });

  it("books from the customer call to action", async () => {
    api.get.mockResolvedValue({ customer: side(), handyman: null });
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/membership" });
    await fireEvent.press(await screen.findByRole("button", { name: "Book a job" }));
    expect(screen).toHavePathname("/");
  });

  it("shows the tier, accessible progress, the ladder and honest planned benefits for each role", async () => {
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/membership" });
    expect(await screen.findByText("As a customer")).toBeOnTheScreen();
    expect(screen.getByText("As a handyman")).toBeOnTheScreen();
    expect(screen.getByText("2 more completed jobs to Gold")).toBeOnTheScreen();
    expect(screen.getByText("3 more completed jobs to Master Handyman")).toBeOnTheScreen();
    expect(screen.getAllByRole("progressbar")).toHaveLength(2);
    expect(screen.getByRole("progressbar", { name: "Progress to Gold" })).toHaveProp("accessibilityValue", { min: 0, max: 100, now: 60, text: "3 of 5 completed jobs to Gold, counted over the last 12 months" });
    expect(screen.getAllByText("Roadmap")).toHaveLength(2);
    expect(screen.getAllByText("Milestones")).toHaveLength(2);
    expect(screen.getAllByText("You are here")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Back to Profile" })).toBeOnTheScreen();
    // Planned, never active, never taken.
    // The customer's next level lists the undecided coupons as planned; the handyman's lists nothing planned without a ladder.
    expect(screen.getAllByText("Planned, not active yet")).toHaveLength(1);
    expect(screen.getByText("Member coupons and discounts are planned. Details are not decided yet.")).toBeOnTheScreen();
    expect(screen.queryByText(/Discounts and coupons/)).toBeNull();
    expect(screen.getAllByText("HandySG does not take any payment or commission today.")).toHaveLength(2);
  });

  it("shows each tier's job need and, for handymen, its planned commission with the planned note", async () => {
    const jobs = [0, 1, 10, 15, 20];
    const pct = [5, 4, 3, 2, 1];
    const ladder = (TIERS as readonly string[]).map((tier, i) => ({ tier, minJobs: jobs[i], plannedCommissionPercent: pct[i] })) as MembershipSide["ladder"];
    api.get.mockResolvedValue({ customer: null, handyman: handymanSide({ ladder }) });
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/membership" });
    expect(await screen.findByText("20 completed jobs")).toBeOnTheScreen();
    expect(screen.getByText("10 completed jobs")).toBeOnTheScreen();
    expect(screen.getByText("Planned commission 5%")).toBeOnTheScreen();
    expect(screen.getByText("Planned commission 1%")).toBeOnTheScreen();
    expect(screen.getByText("HandySG does not take any payment or commission today.")).toBeOnTheScreen();
  });

  it("shows the commission only when the API sends it", async () => {
    api.get.mockResolvedValue({ customer: side(), handyman: handymanSide({ plannedBenefits: { active: false, status: "PLANNED" } }) });
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/membership?role=handyman" });
    await screen.findByText("As a handyman");
    expect(screen.queryByText(/planned commission/)).toBeNull();
    expect(screen.queryByText("Commission")).toBeNull();
  });

  it("says when a tier would drop, and only then", async () => {
    api.get.mockResolvedValue({ customer: side({ tier: "GOLD", dropsTo: "SILVER", dropsOn: "2027-03-03", next: { tier: "PLATINUM", jobsNeeded: 5 } }), handyman: null });
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/membership" });
    expect(await screen.findByText("Gold until 3 Mar 2027 unless you complete more jobs. Your level would then change to Silver.")).toBeOnTheScreen();
  });

  it("says nothing about dropping when it won't, and a top tier has no next", async () => {
    api.get.mockResolvedValue({ customer: side({ tier: "BLACK_PLUS", next: null, jobsCounted: 16 }), handyman: null });
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/membership" });
    expect(await screen.findByText("You are at the highest level. Completed jobs are counted over the last 12 months.")).toBeOnTheScreen();
    expect(screen.queryByText(/unless you complete/)).toBeNull();
  });

  it("lists updates, marks them read once opened and keeps New on the ones that were", async () => {
    api.notices.mockResolvedValue({ unread: 1, items: [{ id: "Mn000001", type: "TIER_UP", role: "CUSTOMER", tier: "SILVER", at: "2026-12-10T10:00:00+08:00", read: false }, { id: "Mn000002", type: "TIER_DOWN_WARNING_7", role: "HANDYMAN", tier: "SILVER", at: "2026-12-01T10:00:00+08:00", read: true }] });
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/membership" });
    expect(await screen.findByText("Your level went up to Silver.")).toBeOnTheScreen();
    expect(screen.getByText("Your level may change within 7 days unless you complete more jobs.")).toBeOnTheScreen();
    expect(screen.getByText("New")).toBeOnTheScreen();
    await waitFor(() => expect(api.markRead).toHaveBeenCalledWith(undefined, "access-1"));
  });

  it("celebrates a new level once, and never again on a later open", async () => {
    const up = { id: "Mn000009", type: "TIER_UP" as const, role: "CUSTOMER" as const, tier: "SILVER" as const, at: "2026-12-10T10:00:00+08:00", read: false };
    api.notices.mockResolvedValue({ unread: 1, items: [up] });
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/membership" });
    expect(await screen.findByText("You reached Silver")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Got it" }));
    expect(screen.queryByText("You reached Silver")).toBeNull();
  });

  it("does not celebrate a level already seen", async () => {
    api.notices.mockResolvedValue({ unread: 0, items: [{ id: "Mn000010", type: "TIER_UP", role: "CUSTOMER", tier: "SILVER", at: "2026-12-10T10:00:00+08:00", read: true }] });
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/membership" });
    expect(await screen.findByText("Your level went up to Silver.")).toBeOnTheScreen();
    expect(screen.queryByText("You reached Silver")).toBeNull();
  });

  it("goes back to Wallet when opened from the handyman card, Profile otherwise", async () => {
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/membership?role=handyman" });
    expect(await screen.findByRole("button", { name: "Back to Wallet" })).toBeOnTheScreen();
  });

  it("does not mark anything read when there is nothing new", async () => {
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/membership" });
    expect(await screen.findByText("No updates yet.")).toBeOnTheScreen();
    expect(api.markRead).not.toHaveBeenCalled();
  });

  it("says plainly that membership is off when opened with it off", async () => {
    api.get.mockResolvedValue(null);
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/membership" });
    expect(await screen.findByText("Membership isn’t available right now.")).toBeOnTheScreen();
  });

  it("offers a retry on an error", async () => {
    api.get.mockRejectedValueOnce(new ApiError(500, "server_error", "Something went wrong."));
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/membership" });
    expect(await screen.findByText("Couldn’t load your membership")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("As a customer")).toBeOnTheScreen();
  });

  it("keeps the tier names in English in every language", async () => {
    await signInHandyman();
    await act(async () => setLanguage("zh"));
    await renderRouter(appRoutes, { initialUrl: "/membership" });
    expect(await screen.findByText("作为客户")).toBeOnTheScreen();
    expect(screen.getAllByText("Silver").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Black+").length).toBeGreaterThan(0);
  });
});

describe("Black+ member card and year recap", () => {
  const top = (over: Partial<MembershipSide> = {}) => side({ tier: "BLACK_PLUS", next: null, jobsCounted: 16, memberSince: "2027-12-03", memberCode: "HSG-ABCD-EF12", ...over });
  const recap = (over = {}) => ({ windowDays: 365, eligible: true, jobsCompleted: 12, tradesBreakdown: { PLUMBER: 7, ELECTRICIAN: 5, LOCKSMITH: 0 }, distinctHandymen: 3, bookedAgainCount: 0, ...over });
  const open = async (customer: MembershipSide | null, handyman: MembershipSide | null = null, perksActive = true) => {
    api.get.mockResolvedValue({ customer, handyman, perksActive });
    await signInHandyman();
    await renderRouter(appRoutes, { initialUrl: "/membership" });
  };

  it("shows the member card for Black+ with the date and the private code", async () => {
    await open(top());
    const card = await screen.findByTestId("member-card");
    expect(card).toBeOnTheScreen();
    expect(screen.getByText("At Black+ since Dec 2027")).toBeOnTheScreen();
    expect(screen.getByText("HSG-ABCD-EF12")).toBeOnTheScreen();
    expect(screen.queryByText(/At this level since/)).toBeNull();
    expect(card.props.accessibilityLabel).toContain("H S G - A B C D - E F 1 2");
  });

  it("shows no member card while perks are not active, and the hero keeps its level-since line", async () => {
    await open(top(), null, false);
    await screen.findByText("As a customer");
    expect(screen.queryByTestId("member-card")).toBeNull();
    expect(screen.getByText(/At this level since/)).toBeOnTheScreen();
  });

  it("shows no card below Black+, and no code", async () => {
    await open(side({ memberSince: "2026-12-31T23:59:00+08:00", memberCode: "HSG-ZZZZ-0000" }));
    await screen.findByText("As a customer");
    expect(screen.queryByTestId("member-card")).toBeNull();
    expect(screen.queryByText("HSG-ZZZZ-0000")).toBeNull();
  });

  it("has no card without a member date, and none for a handyman", async () => {
    await open(top({ memberSince: undefined, memberCode: undefined }), top({ role: "HANDYMAN" }));
    await screen.findByText("As a customer");
    expect(screen.queryByTestId("member-card")).toBeNull();
    expect(screen.queryByText(/Black\+ since/)).toBeNull();
  });

  it("shows the recap only when eligible, hiding any stat that is zero", async () => {
    api.recap.mockResolvedValue(recap());
    await open(top());
    expect(await screen.findByText("Year recap")).toBeOnTheScreen();
    expect(screen.getByText("12 completed jobs in the last 12 months")).toBeOnTheScreen();
    expect(screen.getByText("Plumber: 7")).toBeOnTheScreen();
    expect(screen.getByText("Electrician: 5")).toBeOnTheScreen();
    expect(screen.queryByText(/Locksmith/)).toBeNull();
    expect(screen.getByText("You worked with 3 handymen")).toBeOnTheScreen();
    expect(screen.queryByText(/asked for a favourite handyman/)).toBeNull();
  });

  it.each([
    ["not eligible", () => api.recap.mockResolvedValue(recap({ eligible: false }))],
    ["no jobs", () => api.recap.mockResolvedValue(recap({ jobsCompleted: 0 }))],
    ["an older server", () => api.recap.mockResolvedValue(null)],
    ["failing", () => api.recap.mockRejectedValue(new ApiError(500, "server_error", "Oops"))],
  ])("shows no recap when %s", async (_n, arrange) => {
    arrange();
    await open(top());
    await screen.findByText("As a customer");
    await waitFor(() => expect(api.recap).toHaveBeenCalled());
    expect(screen.queryByText("Year recap")).toBeNull();
  });

  it("does not even ask below Black+ or for a handyman", async () => {
    await open(side(), top({ role: "HANDYMAN" }));
    await screen.findByText("As a handyman");
    expect(api.recap).not.toHaveBeenCalled();
  });
});
