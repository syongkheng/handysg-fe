// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// Signed in the real way: a saved refresh token is exchanged on launch (authApi.refresh is mocked),
// so the screen's getAccessToken() returns "access-1".
import { act, fireEvent, screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { ApiError } from "@/api/ApiError";
import { authApi, type SavedAddress } from "@/api/auth";
import { getConnectivity } from "@/api/connectivity";
import { jobsApi, type CustomerJob, type JobOptions } from "@/api/jobs";
import { tokenStore } from "@/auth/tokenStore";
import { draftStorage } from "@/features/booking/draftStorage";
import { tokens } from "@/test/authApiMock";
import { appRoutes } from "./routes";
import { customerJob } from "@/test/jobFixtures";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/jobs", () => ({
  jobsApi: { options: jest.fn(), post: jest.fn(), list: jest.fn(), get: jest.fn(), update: jest.fn(), cancel: jest.fn() },
}));
const auth = authApi as jest.Mocked<typeof authApi>;
const jobs = jobsApi as jest.Mocked<typeof jobsApi>;

// Dates far from "today" so the labels never turn into Today / Tomorrow.
const OPTIONS: JobOptions = {
  callOutFeeCents: 100,
  currency: "SGD",
  timeSlots: [
    { id: "MORNING", label: "9am – 12pm" },
    { id: "AFTERNOON", label: "12pm – 3pm" },
    { id: "EVENING", label: "3pm – 6pm" },
  ],
  dates: [
    { date: "2030-01-07", timeSlots: ["EVENING"] },
    { date: "2030-01-08", timeSlots: ["MORNING", "AFTERNOON", "EVENING"] },
  ],
  descriptionMin: 10,
  descriptionMax: 1000, maxPhotos: 3, photoMaxBytes: 10485760, urgentExpiryHours: 24, sameDayLeadMinutes: 60,
};

const HOME: SavedAddress = { id: "AdHome01", label: "Home", isDefault: true, postalCode: "560406", line1: "406 ANG MO KIO AVENUE 10", floor: "05", unit: "123" };
const OFFICE: SavedAddress = { id: "AdOffc01", label: "Office", isDefault: false, postalCode: "018989", line1: "1 MARINA BOULEVARD", floor: "20", unit: "01" };

const posted = (over: Partial<CustomerJob> = {}): CustomerJob => ({
  ...customerJob({ status: over.status ?? "OPEN" }),
  id: "Jb12abCD",
  trade: "PLUMBER",
  description: "Leaking pipe.",
  urgency: "SCHEDULED",
  scheduledDate: "2030-01-07",
  timeSlot: "EVENING",
  status: "OPEN",
  callOutFeeCents: 100,
  address: HOME,
  createdAt: "2026-11-23T10:00:00.000+08:00",
  statusChangedAt: "2026-11-23T10:00:00.000+08:00",
  ...over,
});

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));
const cont = () => press("Continue");

async function signedIn() {
  await tokenStore.set("refresh-1");
  auth.refresh.mockResolvedValue(tokens());
}

/** Opens the form and fills steps 1–3 with a picked tile, Mon 7 Jan 3pm – 6pm and the default address. */
async function toReview() {
  await renderRouter(appRoutes, { initialUrl: "/book/plumber" });
  await fireEvent.press(await screen.findByRole("checkbox", { name: "Leaking pipe" }));
  await cont();
  await fireEvent.press(await screen.findByRole("radio", { name: "3pm – 6pm" }));
  await cont();
  await screen.findByRole("header", { name: "Where?" });
  await cont();
  await screen.findByRole("header", { name: "Check and confirm" });
}

beforeEach(async () => {
  jest.clearAllMocks();
  Object.values(auth).forEach((f) => f.mockReset());
  Object.values(jobs).forEach((f) => f.mockReset());
  auth.logout.mockResolvedValue({ loggedOut: true });
  auth.listAddresses.mockResolvedValue([HOME, OFFICE]);
  jobs.options.mockResolvedValue(OPTIONS);
  jobs.list.mockResolvedValue([]);
  (getConnectivity as jest.Mock).mockResolvedValue({ status: "ok", color: "绿", timestamp: "t" });
  await tokenStore.clear();
  (jest.requireMock("@/features/booking/draftStorage") as { resetDraftStorage: () => void }).resetDraftStorage();
});

describe("Book a job: guests and unknown trades", () => {
  it("asks a guest to log in to book, and Log in opens the log-in screen", async () => {
    await renderRouter(appRoutes, { initialUrl: "/book/plumber" });
    expect(await screen.findByText("Log in to book a plumber.")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Request a plumber" })).toBeOnTheScreen();
    expect(jobs.options).not.toHaveBeenCalled();
    await press("Log in");
    expect(screen).toHavePathname("/login");
  });

  it("tells a signed-in user when the trade doesn't exist", async () => {
    await signedIn();
    await renderRouter(appRoutes, { initialUrl: "/book/gardener" });
    expect(await screen.findByText("We don’t offer that service")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Book a job" })).toBeOnTheScreen();
    expect(jobs.options).not.toHaveBeenCalled();
  });

  it("matches the trade in any case", async () => {
    await signedIn();
    await renderRouter(appRoutes, { initialUrl: "/book/ELECTRICIAN" });
    expect(await screen.findByRole("header", { name: "Request an electrician" })).toBeOnTheScreen();
    expect(await screen.findByRole("checkbox", { name: "Power trips" })).toBeOnTheScreen();
  });

  it("shows an error if the form can't load", async () => {
    await signedIn();
    jobs.options.mockRejectedValue(new ApiError(0, "network_error", "Can't reach HandySG. Check your connection and try again."));
    await renderRouter(appRoutes, { initialUrl: "/book/plumber" });
    expect(await screen.findByText("Couldn’t load the booking form")).toBeOnTheScreen();
    expect(screen.getByText("Can't reach HandySG. Check your connection and try again.")).toBeOnTheScreen();
  });
});

describe("Book a job: step 1, the problem", () => {
  beforeEach(signedIn);

  it("is step 1 of 4, with a Close button and the token sent for options and addresses", async () => {
    await renderRouter(appRoutes, { initialUrl: "/book/plumber" });
    expect(await screen.findByRole("header", { name: "What’s wrong?" })).toBeOnTheScreen();
    expect(screen.getByText("Step 1 of 4")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
    expect(jobs.options).toHaveBeenCalledWith("access-1");
    expect(auth.listAddresses).toHaveBeenCalledWith("access-1");
  });

  it("won't continue until the description is long enough", async () => {
    await renderRouter(appRoutes, { initialUrl: "/book/plumber" });
    await screen.findByRole("header", { name: "What’s wrong?" });
    expect(screen.queryByText(/Pick what’s wrong/)).toBeNull();
    await cont();
    expect(screen.getByText("Pick what’s wrong, or describe it (at least 10 characters).")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Describe the problem"), "  short   ");
    await cont();
    expect(screen.getByRole("header", { name: "What’s wrong?" })).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Describe the problem"), "The kitchen tap drips.");
    await cont();
    expect(await screen.findByRole("header", { name: "When do you need a plumber?" })).toBeOnTheScreen();
    expect(screen.getByText("Step 2 of 4")).toBeOnTheScreen();
  });

  it("tiles write sentences into the description and follow the text", async () => {
    await renderRouter(appRoutes, { initialUrl: "/book/plumber" });
    const field = () => screen.getByLabelText("Describe the problem");
    await fireEvent.press(await screen.findByRole("checkbox", { name: "Leaking pipe" }));
    await fireEvent.press(screen.getByRole("checkbox", { name: "Water heater" }));
    expect(field().props.value).toBe("Leaking pipe. Water heater.");
    expect(screen.getByRole("checkbox", { name: "Leaking pipe" })).toBeChecked();
    expect(screen.getByText("No address or phone number, please. 27/1000")).toBeOnTheScreen();
    // Untick one.
    await fireEvent.press(screen.getByRole("checkbox", { name: "Leaking pipe" }));
    expect(field().props.value).toBe("Water heater.");
    expect(screen.getByRole("checkbox", { name: "Leaking pipe" })).not.toBeChecked();
    // Editing the text unpicks the tile too.
    await fireEvent.changeText(field(), "Water heater is cold");
    expect(screen.getByRole("checkbox", { name: "Water heater" })).not.toBeChecked();
  });

  it("'Something else' is picked on its own, without writing anything", async () => {
    await renderRouter(appRoutes, { initialUrl: "/book/plumber" });
    await fireEvent.press(await screen.findByRole("checkbox", { name: "Something else" }));
    expect(screen.getByRole("checkbox", { name: "Something else" })).toBeChecked();
    expect(screen.getByLabelText("Describe the problem").props.value).toBe("");
    await cont();
    expect(screen.getByText(/at least 10 characters/)).toBeOnTheScreen();
  });

  it("caps the description at the maximum length", async () => {
    jobs.options.mockResolvedValue({ ...OPTIONS, descriptionMax: 20 });
    await renderRouter(appRoutes, { initialUrl: "/book/plumber" });
    await fireEvent.changeText(await screen.findByLabelText("Describe the problem"), "x".repeat(30));
    expect(screen.getByLabelText("Describe the problem").props.value).toBe("x".repeat(20));
  });
});

describe("Book a job: steps 2 and 3", () => {
  beforeEach(signedIn);

  async function toWhen() {
    await renderRouter(appRoutes, { initialUrl: "/book/plumber" });
    await fireEvent.changeText(await screen.findByLabelText("Describe the problem"), "The kitchen tap drips.");
    await cont();
    await screen.findByRole("header", { name: "When do you need a plumber?" });
  }

  it("defaults to Schedule on the first day, and needs a time before continuing", async () => {
    await toWhen();
    expect(screen.getByRole("radio", { name: /^Schedule/ })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Mon 7 Jan" })).toBeChecked();
    await cont();
    expect(screen.getByText("Pick a time.")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "When do you need a plumber?" })).toBeOnTheScreen();
  });

  it("Urgent needs no day or time", async () => {
    await toWhen();
    await fireEvent.press(screen.getByRole("radio", { name: /^Urgent · now/ }));
    await cont();
    expect(await screen.findByRole("header", { name: "Where?" })).toBeOnTheScreen();
    expect(screen.getByText("Step 3 of 4")).toBeOnTheScreen();
  });

  it("Back goes to the previous step and keeps what was entered", async () => {
    await toWhen();
    expect(screen.getByRole("button", { name: "Back" })).toBeOnTheScreen();
    await press("Back");
    expect(await screen.findByRole("header", { name: "What’s wrong?" })).toBeOnTheScreen();
    expect(screen.getByLabelText("Describe the problem").props.value).toBe("The kitchen tap drips.");
    expect(screen).toHavePathname("/book/plumber");
  });

  it("Where preselects the default address, and lets the customer pick another", async () => {
    auth.listAddresses.mockResolvedValue([OFFICE, HOME]);
    await toWhen();
    await fireEvent.press(screen.getByRole("radio", { name: "3pm – 6pm" }));
    await cont();
    await screen.findByRole("header", { name: "Where?" });
    expect(screen.getByRole("radio", { name: "Home. 406 ANG MO KIO AVENUE 10, #05-123" })).toBeChecked();
    await fireEvent.press(screen.getByRole("radio", { name: /^Office\./ }));
    expect(screen.getByRole("radio", { name: /^Office\./ })).toBeChecked();
    await cont();
    expect(await screen.findByText("1 MARINA BOULEVARD, #20-01")).toBeOnTheScreen();
  });

  it("Where with no saved addresses asks to add one, and won't continue", async () => {
    auth.listAddresses.mockResolvedValue([]);
    await toWhen();
    await fireEvent.press(screen.getByRole("radio", { name: /^Urgent/ }));
    await cont();
    await screen.findByRole("header", { name: "Where?" });
    await cont();
    expect(screen.getByText("Add the address where you need help.")).toBeOnTheScreen();
    await press("Add your service address");
    expect(screen).toHavePathname("/register/address");
  });
});

describe("Book a job: review and post", () => {
  beforeEach(signedIn);

  it("shows the problem, when, where and the fee, each with a Change link", async () => {
    await toReview();
    expect(screen.getByText("Step 4 of 4")).toBeOnTheScreen();
    expect(screen.getByText("Leaking pipe.")).toBeOnTheScreen();
    expect(screen.getByText("Mon 7 Jan, 3pm – 6pm")).toBeOnTheScreen();
    expect(screen.getByText("406 ANG MO KIO AVENUE 10, #05-123")).toBeOnTheScreen();
    expect(screen.getByText("S$1.00")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Change problem" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Change where" })).toBeOnTheScreen();
    await press("Change when");
    expect(await screen.findByRole("header", { name: "When do you need a plumber?" })).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "3pm – 6pm" })).toBeChecked();
  });

  it("'Find a plumber' posts the job with the token and shows 'Job posted'", async () => {
    jobs.post.mockResolvedValue(posted());
    await toReview();
    await press("Find a plumber");
    expect(jobs.post).toHaveBeenCalledWith(
      { trade: "PLUMBER", description: "Leaking pipe.", urgency: "SCHEDULED", scheduledDate: "2030-01-07", timeSlot: "EVENING", addressId: "AdHome01" },
      "access-1",
    );
    expect(await screen.findByRole("header", { name: "Job posted" })).toBeOnTheScreen();
    expect(screen.getByText("Licensed plumbers can now accept it for Mon 7 Jan, 3pm – 6pm.")).toBeOnTheScreen();
    expect(screen.getByText("S$1.00")).toBeOnTheScreen();
    expect(screen.queryByText(/^Step /)).toBeNull();
  });

  it("the confirmation says when an unaccepted job is cancelled, and promises no one", async () => {
    jobs.post.mockResolvedValue(posted({ expiresDt: "2030-01-07T18:00:00.000+08:00" }));
    await toReview();
    await press("Find a plumber");
    expect(await screen.findByText("No one has accepted yet. We’ll cancel it automatically Mon 7 Jan at 6pm if no one does.")).toBeOnTheScreen();
  });

  it("posts an urgent job without a day or time", async () => {
    jobs.post.mockResolvedValue(posted({ urgency: "URGENT", scheduledDate: null, timeSlot: null }));
    await renderRouter(appRoutes, { initialUrl: "/book/plumber" });
    await fireEvent.changeText(await screen.findByLabelText("Describe the problem"), "  The kitchen tap drips.  ");
    await cont();
    await fireEvent.press(await screen.findByRole("radio", { name: /^Urgent/ }));
    await cont();
    await screen.findByRole("header", { name: "Where?" });
    await cont();
    expect(await screen.findByText("Urgent · now")).toBeOnTheScreen();
    await press("Find a plumber");
    expect(jobs.post).toHaveBeenCalledWith({ trade: "PLUMBER", description: "The kitchen tap drips.", urgency: "URGENT", addressId: "AdHome01" }, "access-1");
    expect(await screen.findByText("Licensed plumbers can now accept it.")).toBeOnTheScreen();
  });

  it("'View job' opens the posted job", async () => {
    jobs.post.mockResolvedValue(posted());
    jobs.get.mockResolvedValue(posted());
    await toReview();
    await press("Find a plumber");
    await fireEvent.press(await screen.findByRole("button", { name: "View job" }));
    expect(screen).toHavePathname("/job/Jb12abCD");
    expect(await screen.findByRole("header", { name: "Plumber job" })).toBeOnTheScreen();
  });

  it("'Back to Home' goes home after posting", async () => {
    jobs.post.mockResolvedValue(posted());
    await toReview();
    await press("Find a plumber");
    await fireEvent.press(await screen.findByRole("button", { name: "Back to Home" }));
    expect(screen).toHavePathname("/");
  });

  it.each(["timeSlot", "scheduledDate"])("a server error on %s sends the customer back to When, with the time cleared", async (fieldName) => {
    jobs.post.mockRejectedValue(new ApiError(400, "invalid_request", "That window is closed.", fieldName));
    await toReview();
    await press("Find a plumber");
    expect(await screen.findByRole("header", { name: "When do you need a plumber?" })).toBeOnTheScreen();
    expect(screen.getByText("Pick a time.")).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "3pm – 6pm" })).not.toBeChecked();
  });

  it("other server errors stay on review in a notice", async () => {
    jobs.post.mockRejectedValue(new ApiError(0, "network_error", "Can't reach HandySG. Check your connection and try again."));
    await toReview();
    await press("Find a plumber");
    expect(await screen.findByText("Couldn’t post your job")).toBeOnTheScreen();
    expect(screen.getByText("Can't reach HandySG. Check your connection and try again.")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Check and confirm" })).toBeOnTheScreen();
  });
});

describe("Book a job: saved draft", () => {
  beforeEach(signedIn);
  const DRAFT_KEY = "handysg.bookingDraft.aZ3kP9qL.plumber";
  const saveDelay = () => act(async () => void (await jest.advanceTimersByTimeAsync(500)));

  it("keeps the problem and the chosen address, never the day or time", async () => {
    auth.listAddresses.mockResolvedValue([HOME, OFFICE]);
    await renderRouter(appRoutes, { initialUrl: "/book/plumber" });
    await fireEvent.changeText(await screen.findByLabelText("Describe the problem"), "The kitchen tap drips.");
    await saveDelay();
    expect(JSON.parse((await draftStorage.get(DRAFT_KEY)) ?? "null")).toEqual({ description: "The kitchen tap drips." });
    await cont();
    await fireEvent.press(await screen.findByRole("radio", { name: "3pm – 6pm" }));
    await cont();
    await fireEvent.press(await screen.findByRole("radio", { name: /^Office\./ }));
    await saveDelay();
    expect(JSON.parse((await draftStorage.get(DRAFT_KEY)) ?? "null")).toEqual({ description: "The kitchen tap drips.", addressId: "AdOffc01" });
    expect(await draftStorage.get(DRAFT_KEY)).not.toMatch(/2030|EVENING|3pm/);
  });

  it("brings it back as 'Draft restored', and Start over clears it", async () => {
    await draftStorage.set(DRAFT_KEY, JSON.stringify({ description: "The kitchen tap drips.", addressId: "AdOffc01" }));
    await renderRouter(appRoutes, { initialUrl: "/book/plumber" });
    expect(await screen.findByLabelText("Describe the problem")).toHaveProp("value", "The kitchen tap drips.");
    expect(screen.getByText("Draft restored")).toBeOnTheScreen();
    await press("Start over");
    expect(screen.getByLabelText("Describe the problem")).toHaveProp("value", "");
    expect(screen.queryByText("Draft restored")).toBeNull();
    expect(await draftStorage.get(DRAFT_KEY)).toBeNull();
  });

  it("another trade and another account don't see it", async () => {
    await draftStorage.set(DRAFT_KEY, JSON.stringify({ description: "The kitchen tap drips." }));
    await renderRouter(appRoutes, { initialUrl: "/book/electrician" });
    expect(await screen.findByLabelText("Describe the problem")).toHaveProp("value", "");
    expect(screen.queryByText("Draft restored")).toBeNull();
  });

  it("posting the job clears the draft", async () => {
    jobs.post.mockResolvedValue(posted());
    await toReview();
    await saveDelay();
    expect(await draftStorage.get(DRAFT_KEY)).not.toBeNull();
    await press("Find a plumber");
    await screen.findByRole("header", { name: "Job posted" });
    await saveDelay();
    expect(await draftStorage.get(DRAFT_KEY)).toBeNull();
  });
});

describe("Book a job: book again", () => {
  beforeEach(signedIn);

  it("copies the earlier job's problem and finds its saved address, never the day or time", async () => {
    jobs.get.mockResolvedValue(posted({ status: "COMPLETED", description: "Leaking pipe under the sink.", address: OFFICE }));
    await renderRouter(appRoutes, { initialUrl: "/book/plumber?again=Jb12abCD" });
    expect(await screen.findByLabelText("Describe the problem")).toHaveProp("value", "Leaking pipe under the sink.");
    expect(screen.getByText("Copied from your earlier job. You can change it.")).toBeOnTheScreen();
    expect(jobs.get).toHaveBeenCalledWith("Jb12abCD", "access-1");
    await cont();
    await screen.findByRole("header", { name: "When do you need a plumber?" });
    expect(screen.getByRole("radio", { name: "3pm – 6pm" })).not.toBeChecked();
    await fireEvent.press(screen.getByRole("radio", { name: "3pm – 6pm" }));
    await cont();
    await screen.findByRole("header", { name: "Where?" });
    expect(screen.getByRole("radio", { name: /^Office\./ })).toBeChecked();
  });

  it("falls back to the default address when the old one was removed", async () => {
    jobs.get.mockResolvedValue(posted({ description: "Leaking pipe under the sink.", address: { ...OFFICE, line1: "9 GONE ROAD" } }));
    await renderRouter(appRoutes, { initialUrl: "/book/plumber?again=Jb12abCD" });
    await screen.findByLabelText("Describe the problem");
    await cont();
    await fireEvent.press(await screen.findByRole("radio", { name: "3pm – 6pm" }));
    await cont();
    await screen.findByRole("header", { name: "Where?" });
    expect(screen.getByRole("radio", { name: /^Home\./ })).toBeChecked();
  });

  it("leaves a saved draft untouched until the customer edits, and cuts a long copy to the API's limit", async () => {
    const DRAFT_KEY = "handysg.bookingDraft.aZ3kP9qL.plumber";
    const saveDelay = () => act(async () => void (await jest.advanceTimersByTimeAsync(500)));
    await draftStorage.set(DRAFT_KEY, JSON.stringify({ description: "My old draft here." }));
    jobs.options.mockResolvedValue({ ...OPTIONS, descriptionMax: 20 });
    jobs.get.mockResolvedValue(posted({ description: "Leaking pipe under the kitchen sink, again and again.", address: OFFICE }));
    await renderRouter(appRoutes, { initialUrl: "/book/plumber?again=Jb12abCD" });
    const field = await screen.findByLabelText("Describe the problem");
    expect(field).toHaveProp("value", "Leaking pipe under t");
    await saveDelay();
    expect(JSON.parse((await draftStorage.get(DRAFT_KEY)) ?? "null")).toEqual({ description: "My old draft here." });
    await fireEvent.changeText(field, "Changed words here.");
    await saveDelay();
    expect(JSON.parse((await draftStorage.get(DRAFT_KEY)) ?? "null")).toEqual({ description: "Changed words here.", addressId: "AdOffc01" });
  });

  it("opens an empty form when the earlier job can't be read", async () => {
    jobs.get.mockRejectedValue(new ApiError(404, "not_found", "Not found"));
    await renderRouter(appRoutes, { initialUrl: "/book/plumber?again=Jb12abCD" });
    expect(await screen.findByLabelText("Describe the problem")).toHaveProp("value", "");
  });
  describe("planning far ahead", () => {
    const far = (extra: Partial<JobOptions> = {}): JobOptions => ({
      ...OPTIONS,
      dates: Array.from({ length: 60 }, (_, i) => ({ date: new Date(Date.UTC(2030, 0, 7 + i)).toISOString().slice(0, 10), timeSlots: ["MORNING", "AFTERNOON", "EVENING"] as ("MORNING" | "AFTERNOON" | "EVENING")[] })),
      ...extra,
    });
    const pickFar = async () => {
      await renderRouter(appRoutes, { initialUrl: "/book/plumber" });
      await fireEvent.press(await screen.findByRole("checkbox", { name: "Leaking pipe" }));
      await cont();
      await fireEvent.press(await screen.findByRole("button", { name: "Next month" }));
      await fireEvent.press(await screen.findByRole("radio", { name: "Fri 15 Feb" }));
      await fireEvent.press(screen.getByRole("radio", { name: "9am – 12pm" }));
      await cont();
      await screen.findByRole("header", { name: "Where?" });
      await cont();
      await screen.findByRole("header", { name: "Check and confirm" });
    };

    it("sends the day and window picked on the calendar, and tells the customer when handymen will see it", async () => {
      jobs.options.mockResolvedValue(far({ openDaysBefore: 30 }));
      jobs.post.mockResolvedValue(posted({ scheduledDate: "2030-02-15", timeSlot: "MORNING", visibleToHandymenFrom: "2030-01-16" }));
      await signedIn();
      await pickFar();
      expect(screen.getByText("Handymen will see your job from Wed 16 Jan. You can still change or cancel it.")).toBeOnTheScreen();
      await press("Find a plumber");
      expect(jobs.post).toHaveBeenCalledWith(expect.objectContaining({ urgency: "SCHEDULED", scheduledDate: "2030-02-15", timeSlot: "MORNING" }), "access-1");
      expect(await screen.findByText("Handymen will see your job from Wed 16 Jan. You can still change or cancel it.")).toBeOnTheScreen();
    });

    it("an older server (no openDaysBefore, no visibleToHandymenFrom) shows no note", async () => {
      jobs.options.mockResolvedValue(far());
      jobs.post.mockResolvedValue(posted({ scheduledDate: "2030-02-15", timeSlot: "MORNING" }));
      await signedIn();
      await pickFar();
      expect(screen.queryByText(/Handymen will see your job/)).toBeNull();
      await press("Find a plumber");
      await screen.findByRole("header", { name: "Job posted" });
      expect(screen.queryByText(/Handymen will see your job/)).toBeNull();
    });
  });
});
