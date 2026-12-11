// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// Favourite handymen (flag `job.favourites_enabled`): the completed job's actions, booking again, the list, Profile's row.
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import { ApiError } from "@/api/ApiError";
import { authApi, type SavedAddress } from "@/api/auth";
import { favouritesApi, type Favourite } from "@/api/favourites";
import { jobsApi, type JobOptions } from "@/api/jobs";
import { forgetFavourites } from "@/features/favourites/useFavourites";
import { tokenStore } from "@/auth/tokenStore";
import { resetLanguage, setLanguage } from "@/i18n";
import { favs } from "@/i18n/messages/favs";
import { tokens } from "@/test/authApiMock";
import { customerJob } from "@/test/jobFixtures";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(() => Promise.resolve([])), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/jobs", () => ({
  ...jest.requireActual("@/api/jobs"),
  jobsApi: Object.fromEntries(["options", "post", "list", "get", "update", "cancel", "approveQuote", "declineQuote"].map((k) => [k, jest.fn()])),
}));
jest.mock("@/api/favourites", () => ({ favouritesApi: { list: jest.fn(), save: jest.fn(), remove: jest.fn() } }));
const auth = authApi as jest.Mocked<typeof authApi>;
const jobs = jobsApi as jest.Mocked<typeof jobsApi>;
const api = favouritesApi as jest.Mocked<typeof favouritesApi>;

const HOME: SavedAddress = { id: "AdHome01", label: "Home", isDefault: true, postalCode: "560406", line1: "406 ANG MO KIO AVENUE 10", floor: "05", unit: "123" };
const OFFICE: SavedAddress = { id: "AdOffc01", label: "Office", isDefault: false, postalCode: "018989", line1: "1 MARINA BOULEVARD", floor: "20", unit: "01" };
const OPTIONS: JobOptions = {
  callOutFeeCents: 100,
  currency: "SGD",
  timeSlots: [{ id: "MORNING", label: "9am – 12pm" }],
  dates: [{ date: "2030-01-08", timeSlots: ["MORNING"] }],
  descriptionMin: 10,
  descriptionMax: 1000,
  maxPhotos: 3,
  photoMaxBytes: 10485760,
  urgentExpiryHours: 24,
  sameDayLeadMinutes: 60,
};
const SAM: Favourite = { id: "Fv000001", username: "sam_the_plumber", trades: ["PLUMBER"], ratingAvg: 4.6, ratingCount: 12 };
const completed = (over = {}) => customerJob({ status: "COMPLETED", canFavourite: true, isFavourite: false, favouriteId: null, ...over });

const openJob = async (job = completed()) => {
  jobs.get.mockResolvedValue(job);
  await renderRouter(appRoutes, { initialUrl: "/job/Jb12abCD" });
  await screen.findByRole("header", { name: /job$/ });
};
const tap = async (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));

beforeEach(async () => {
  forgetFavourites();
  jest.clearAllMocks();
  Object.values(auth).forEach((f) => f.mockReset());
  [jobs, api].forEach((m) => Object.values(m).forEach((f) => (f as jest.Mock).mockReset()));
  auth.listAddresses.mockResolvedValue([HOME, OFFICE]);
  api.list.mockResolvedValue([SAM]);
  jobs.options.mockResolvedValue(OPTIONS);
  await tokenStore.set("refresh-1");
  auth.refresh.mockResolvedValue(tokens());
});
afterEach(() => resetLanguage());

describe("completed job: your handyman", () => {
  it("offers 'Save as favourite' when the server says they can be saved", async () => {
    await openJob();
    expect(await screen.findByRole("button", { name: "Save sam_the_plumber as a favourite" })).toBeOnTheScreen();
    expect(screen.getByText("Save as favourite")).toBeOnTheScreen();
    expect(screen.queryByText("Book again with sam_the_plumber")).toBeNull();
  });

  it("saves, shows it at once, and then offers Book again with them and Remove", async () => {
    api.save.mockResolvedValue(SAM);
    await openJob();
    await fireEvent.press(await screen.findByRole("button", { name: "Save sam_the_plumber as a favourite" }));
    expect(api.save).toHaveBeenCalledWith("Jb12abCD", "access-1");
    expect(await screen.findByText("Book again with sam_the_plumber")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Remove sam_the_plumber from favourites" })).toBeOnTheScreen();
    expect(screen.getByText("sam_the_plumber is one of your favourites.")).toBeOnTheScreen();
  });

  it("a 404 on save says only 'Not available right now' and puts the button back", async () => {
    api.save.mockRejectedValue(new ApiError(404, "not_found", "Job not found"));
    await openJob();
    await fireEvent.press(await screen.findByRole("button", { name: "Save sam_the_plumber as a favourite" }));
    expect(await screen.findByText("Not available right now")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Save sam_the_plumber as a favourite" })).toBeEnabled();
    expect(screen.queryByText(/Job not found/)).toBeNull();
  });

  it("says plainly when the favourites are full", async () => {
    api.save.mockRejectedValue(new ApiError(409, "too_many_favourites", "x"));
    await openJob();
    await fireEvent.press(await screen.findByRole("button", { name: "Save sam_the_plumber as a favourite" }));
    expect(await screen.findByText(/saved as many favourites as you can/)).toBeOnTheScreen();
  });

  it("removes a favourite, and puts it back with a note if that fails", async () => {
    api.remove.mockRejectedValueOnce(new ApiError(500, "server_error", "Something went wrong"));
    api.remove.mockResolvedValueOnce({});
    await openJob(completed({ isFavourite: true, canFavourite: false, favouriteId: "Fv000001" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Remove sam_the_plumber from favourites" }));
    expect(api.remove).toHaveBeenCalledWith("Fv000001", "access-1");
    expect(await screen.findByText("Couldn’t remove this favourite")).toBeOnTheScreen();
    expect(screen.getByText("sam_the_plumber is one of your favourites.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Remove sam_the_plumber from favourites" }));
    expect(await screen.findByRole("button", { name: "Save sam_the_plumber as a favourite" })).toBeOnTheScreen();
  });

  it("Book again with them opens the booking for that trade with the favourite and the job's address", async () => {
    await openJob(completed({ isFavourite: true, canFavourite: false, favouriteId: "Fv000001", address: OFFICE }));
    await fireEvent.press(await screen.findByText("Book again with sam_the_plumber"));
    expect(screen).toHavePathname("/book/plumber");
    expect(screen).toHaveSearchParams({ trade: "plumber", favourite: "Fv000001", from: "Jb12abCD" });
  });

  it("flag off (no favourites keys): no favourites UI, and no favourites call", async () => {
    await openJob(customerJob({ status: "COMPLETED" }));
    expect(await screen.findByText("Your handyman")).toBeOnTheScreen();
    expect(screen.queryByText("Save as favourite")).toBeNull();
    expect(screen.queryByText(/Book again with/)).toBeNull();
    expect(api.list).not.toHaveBeenCalled();
  });

  it("shows nothing when the handyman can't be saved or removed now (both false)", async () => {
    await openJob(completed({ canFavourite: false, isFavourite: false }));
    expect(await screen.findByText("Your handyman")).toBeOnTheScreen();
    expect(screen.queryByText("Save as favourite")).toBeNull();
  });
});

describe("an open job that asked for a favourite", () => {
  it("says who it is with, and that others can still take it", async () => {
    await openJob(customerJob({ preferredHandyman: { username: "sam_the_plumber" } }));
    expect(await screen.findByText("With sam_the_plumber")).toBeOnTheScreen();
    expect(screen.getByText(/stays open to other handymen too/)).toBeOnTheScreen();
  });
  it("says nothing without one", async () => {
    await openJob(customerJob({ preferredHandyman: null }));
    expect(screen.queryByText(/^With /)).toBeNull();
  });
});

describe("booking again with a favourite", () => {
  const book = (url = "/book/plumber?favourite=Fv000001&from=Jb12abCD") => renderRouter(appRoutes, { initialUrl: url });
  const posted = (over = {}) => ({ ...customerJob({ status: "OPEN" }), id: "Jb99xxYY", address: HOME, ...over });

  it("shows a removable 'With' chip, copies the trade's saved address but never the description, and sends the favourite's id", async () => {
    jobs.get.mockResolvedValue(completed({ description: "Old leak under the sink.", address: OFFICE }));
    jobs.post.mockResolvedValue(posted());
    await book();
    expect(await screen.findByRole("button", { name: "Remove sam_the_plumber from this booking" })).toBeOnTheScreen();
    expect(screen.getByText("With sam_the_plumber")).toBeOnTheScreen();
    expect(screen.getByLabelText("Describe the problem")).toHaveProp("value", "");
    expect(api.list).toHaveBeenCalledWith("access-1");
    await fireEvent.changeText(screen.getByLabelText("Describe the problem"), "A new leak in the bathroom.");
    await tap("Continue");
    await screen.findByRole("header", { name: "When do you need a plumber?" });
    await fireEvent.press(await screen.findByRole("radio", { name: "9am – 12pm" }));
    await tap("Continue");
    await screen.findByRole("header", { name: "Where?" });
    expect(screen.getByRole("radio", { name: /^Office\./ })).toBeChecked();
    await tap("Continue");
    await screen.findByRole("header", { name: /^Check/ });
    expect(screen.getByText("With sam_the_plumber")).toBeOnTheScreen();
    await tap(/^Find a plumber/);
    await waitFor(() => expect(jobs.post).toHaveBeenCalled());
    expect(jobs.post.mock.calls[0][0]).toMatchObject({ trade: "PLUMBER", addressId: "AdOffc01", preferredHandymanId: "Fv000001" });
  });

  it("removing the chip books normally, with no preferred handyman", async () => {
    jobs.post.mockResolvedValue(posted());
    await book("/book/plumber?favourite=Fv000001");
    await fireEvent.press(await screen.findByRole("button", { name: "Remove sam_the_plumber from this booking" }));
    expect(screen.queryByText("With sam_the_plumber")).toBeNull();
    await fireEvent.changeText(screen.getByLabelText("Describe the problem"), "A new leak in the bathroom.");
    await tap("Continue");
    await screen.findByRole("header", { name: "When do you need a plumber?" });
    await fireEvent.press(await screen.findByRole("radio", { name: "9am – 12pm" }));
    await tap("Continue");
    await screen.findByRole("header", { name: "Where?" });
    await tap("Continue");
    await screen.findByRole("header", { name: /^Check/ });
    await tap(/^Find a plumber/);
    await waitFor(() => expect(jobs.post).toHaveBeenCalled());
    expect(jobs.post.mock.calls[0][0]).not.toHaveProperty("preferredHandymanId");
  });

  it.each([
    ["is no longer in the list", [] as Favourite[], null],
    ["does not do this trade any more", [{ ...SAM, trades: ["LOCKSMITH" as const] }], "sam_the_plumber"],
  ])("drops the chip and says nothing about why when the favourite %s", async (_why, list, name) => {
    api.list.mockResolvedValue(list);
    await book("/book/plumber?favourite=Fv000001");
    expect(await screen.findByText(name ? "sam_the_plumber isn’t available for this booking right now. You can carry on as usual." : "We could not add your favourite handyman to this booking. You can still post it as normal.")).toBeOnTheScreen();
    expect(screen.queryByText("With sam_the_plumber")).toBeNull();
    expect(screen.getByLabelText("Describe the problem")).toBeOnTheScreen();
  });

  it("flag off (list answers null): drops the chip the same way", async () => {
    api.list.mockResolvedValue(null);
    await book("/book/plumber?favourite=Fv000001");
    expect(await screen.findByText(/We could not add your favourite/)).toBeOnTheScreen();
  });

  it("a 404 or trade_mismatch when posting drops the chip, books nothing and lets them try again", async () => {
    jobs.post.mockRejectedValueOnce(new ApiError(422, "trade_mismatch", "x"));
    await book("/book/plumber?favourite=Fv000001");
    await screen.findByText("With sam_the_plumber");
    await fireEvent.changeText(screen.getByLabelText("Describe the problem"), "A new leak in the bathroom.");
    await tap("Continue");
    await screen.findByRole("header", { name: "When do you need a plumber?" });
    await fireEvent.press(await screen.findByRole("radio", { name: "9am – 12pm" }));
    await tap("Continue");
    await screen.findByRole("header", { name: "Where?" });
    await tap("Continue");
    await screen.findByRole("header", { name: /^Check/ });
    await tap(/^Find a plumber/);
    expect(await screen.findByText(/isn’t available for this booking right now/)).toBeOnTheScreen();
    expect(screen.queryByText("With sam_the_plumber")).toBeNull();
    jobs.post.mockResolvedValueOnce(posted());
    await tap(/^Find a plumber/);
    await waitFor(() => expect(jobs.post).toHaveBeenCalledTimes(2));
    expect(jobs.post.mock.calls[1][0]).not.toHaveProperty("preferredHandymanId");
  });

  it("a 404 on posting that is about something else (the favourite is still there) shows the real error and keeps the chip", async () => {
    jobs.post.mockRejectedValueOnce(new ApiError(404, "not_found", "Address not found"));
    await book("/book/plumber?favourite=Fv000001");
    await screen.findByText("With sam_the_plumber");
    await fireEvent.changeText(screen.getByLabelText("Describe the problem"), "A new leak in the bathroom.");
    await tap("Continue");
    await screen.findByRole("header", { name: "When do you need a plumber?" });
    await fireEvent.press(await screen.findByRole("radio", { name: "9am – 12pm" }));
    await tap("Continue");
    await screen.findByRole("header", { name: "Where?" });
    await tap("Continue");
    await screen.findByRole("header", { name: /^Check/ });
    await tap(/^Find a plumber/);
    expect(await screen.findByText("Address not found")).toBeOnTheScreen();
    expect(screen.getByText("With sam_the_plumber")).toBeOnTheScreen();
    expect(screen.queryByText(/We could not add your favourite/)).toBeNull();
  });

  it("a 404 on posting when the list no longer has the favourite drops the chip", async () => {
    jobs.post.mockRejectedValueOnce(new ApiError(404, "not_found", "Favourite not found"));
    await book("/book/plumber?favourite=Fv000001");
    await screen.findByText("With sam_the_plumber");
    api.list.mockResolvedValue([]);
    await fireEvent.changeText(screen.getByLabelText("Describe the problem"), "A new leak in the bathroom.");
    await tap("Continue");
    await screen.findByRole("header", { name: "When do you need a plumber?" });
    await fireEvent.press(await screen.findByRole("radio", { name: "9am – 12pm" }));
    await tap("Continue");
    await screen.findByRole("header", { name: "Where?" });
    await tap("Continue");
    await screen.findByRole("header", { name: /^Check/ });
    await tap(/^Find a plumber/);
    expect(await screen.findByText(/isn’t available for this booking right now/)).toBeOnTheScreen();
    expect(screen.queryByText("With sam_the_plumber")).toBeNull();
  });

  it("with no favourite param nothing about favourites is asked or shown", async () => {
    await book("/book/plumber");
    expect(await screen.findByLabelText("Describe the problem")).toBeOnTheScreen();
    expect(api.list).not.toHaveBeenCalled();
  });
});

describe("Favourites page", () => {
  it("lists username, trade, rating and the actions", async () => {
    api.list.mockResolvedValue([SAM, { id: "Fv000002", username: "newbie", trades: ["PLUMBER", "ELECTRICIAN"], ratingAvg: null, ratingCount: 0 }]);
    await renderRouter(appRoutes, { initialUrl: "/favourites" });
    expect(await screen.findByText("sam_the_plumber")).toBeOnTheScreen();
    expect(screen.getByText("4.6 (12 ratings)")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Back to Profile" })).toBeOnTheScreen();
    expect(screen.getByText("New")).toBeOnTheScreen();
    expect(screen.getByText("Plumber · Electrician")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Book again with newbie: Electrician" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Remove sam_the_plumber from favourites" })).toBeOnTheScreen();
  });

  it("Book again opens the booking for that trade with the favourite", async () => {
    await renderRouter(appRoutes, { initialUrl: "/favourites" });
    await fireEvent.press(await screen.findByRole("button", { name: "Book again with sam_the_plumber: Plumber" }));
    expect(screen).toHavePathname("/book/plumber");
    expect(screen).toHaveSearchParams({ trade: "plumber", favourite: "Fv000001" });
  });

  it("removes one and shows the empty state after the last", async () => {
    api.remove.mockResolvedValue({});
    await renderRouter(appRoutes, { initialUrl: "/favourites" });
    await fireEvent.press(await screen.findByRole("button", { name: "Remove sam_the_plumber from favourites" }));
    expect(api.remove).toHaveBeenCalledWith("Fv000001", "access-1");
    expect(await screen.findByText("No favourites yet")).toBeOnTheScreen();
  });

  it("keeps the row and says so when removing fails", async () => {
    api.remove.mockRejectedValue(new ApiError(500, "server_error", "Something went wrong"));
    await renderRouter(appRoutes, { initialUrl: "/favourites" });
    await fireEvent.press(await screen.findByRole("button", { name: "Remove sam_the_plumber from favourites" }));
    expect(await screen.findByText("Couldn’t remove this favourite")).toBeOnTheScreen();
    expect(screen.getByText("sam_the_plumber")).toBeOnTheScreen();
  });

  it("shows the empty state with nothing saved", async () => {
    api.list.mockResolvedValueOnce([]);
    await renderRouter(appRoutes, { initialUrl: "/favourites" });
    expect(await screen.findByText("No favourites yet")).toBeOnTheScreen();
  });

  it("error then try again", async () => {
    api.list.mockRejectedValueOnce(new ApiError(500, "server_error", "Something went wrong"));
    await renderRouter(appRoutes, { initialUrl: "/favourites" });
    expect(await screen.findByText("Couldn’t load your favourites")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("sam_the_plumber")).toBeOnTheScreen();
  });

  it("keeps the loaded list and shows a small notice when a later reload fails", async () => {
    await renderRouter(appRoutes, { initialUrl: "/favourites" });
    await screen.findByText("sam_the_plumber");
    api.list.mockRejectedValue(new ApiError(500, "server_error", "Something went wrong"));
    await act(async () => router.push("/language"));
    await act(async () => router.back());
    expect(await screen.findByText("Couldn’t load your favourites")).toBeOnTheScreen();
    expect(screen.getByText("sam_the_plumber")).toBeOnTheScreen();
  });

  it("while one removal is on its way the other rows wait", async () => {
    api.list.mockResolvedValue([SAM, { ...SAM, id: "Fv000002", username: "newbie" }]);
    api.remove.mockReturnValue(new Promise(() => {}));
    await renderRouter(appRoutes, { initialUrl: "/favourites" });
    await fireEvent.press(await screen.findByRole("button", { name: "Remove sam_the_plumber from favourites" }));
    expect(screen.getByRole("button", { name: "Remove newbie from favourites" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Book again with newbie: Plumber" })).toBeDisabled();
  });

  it("says it isn't available when the server has favourites off", async () => {
    api.list.mockResolvedValue(null);
    await renderRouter(appRoutes, { initialUrl: "/favourites" });
    expect(await screen.findByText("Favourites aren’t available right now.")).toBeOnTheScreen();
  });

  it.each(["zh", "ms", "ta"] as const)("is drawn in %s", async (locale) => {
    setLanguage(locale);
    await renderRouter(appRoutes, { initialUrl: "/favourites" });
    expect(await screen.findByText(favs[locale]["favs.intro"])).toBeOnTheScreen();
    expect(screen.getByText("sam_the_plumber")).toBeOnTheScreen();
    expect(screen.queryByText("Favourites")).toBeNull();
  });
});

describe("Profile's Favourites row", () => {
  it("is there when favourites are on, and opens the page", async () => {
    await renderRouter(appRoutes, { initialUrl: "/profile" });
    await fireEvent.press(await screen.findByRole("link", { name: "Your favourite handymen" }));
    expect(screen).toHavePathname("/favourites");
  });

  it("keeps the row when a later focus fails to load, and has it at once when favourites are opened", async () => {
    await renderRouter(appRoutes, { initialUrl: "/profile" });
    await screen.findByRole("link", { name: "Your favourite handymen" });
    api.list.mockRejectedValue(new ApiError(500, "server_error", "Something went wrong"));
    await act(async () => router.push("/language"));
    await act(async () => router.back());
    await waitFor(() => expect(api.list).toHaveBeenCalledTimes(2));
    expect(screen.getByRole("link", { name: "Your favourite handymen" })).toBeOnTheScreen();
  });

  it.each([
    ["off (null)", () => api.list.mockResolvedValue(null)],
    ["an older server (404)", () => api.list.mockRejectedValue(new ApiError(404, "not_found", "Not found"))],
    ["unreachable", () => api.list.mockRejectedValue(new ApiError(0, "network_error", "Offline"))],
  ])("is not there when favourites are %s", async (_name, arrange) => {
    arrange();
    await renderRouter(appRoutes, { initialUrl: "/profile" });
    expect(await screen.findByRole("link", { name: /^Your addresses/ })).toBeOnTheScreen();
    await waitFor(() => expect(api.list).toHaveBeenCalled());
    expect(screen.queryByRole("link", { name: "Your favourite handymen" })).toBeNull();
  });
});
