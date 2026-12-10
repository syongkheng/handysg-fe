// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// The customer's open job once handymen can offer: the offers list, choosing, declining, the offer chat.
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { ApiError } from "@/api/ApiError";
import { authApi } from "@/api/auth";
import { jobsApi } from "@/api/jobs";
import { notificationsApi } from "@/api/notifications";
import { messagesApi } from "@/api/messages";
import { offersApi, type CustomerOffer } from "@/api/offers";
import { tokenStore } from "@/auth/tokenStore";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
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
jest.mock("@/api/messages", () => ({ ...jest.requireActual("@/api/messages"), messagesApi: { list: jest.fn(), send: jest.fn() } }));
jest.mock("@/api/offers", () => ({ offersApi: Object.fromEntries(["list", "choose", "decline", "messages", "send"].map((k) => [k, jest.fn()])) }));
const auth = authApi as jest.Mocked<typeof authApi>;
const jobs = jobsApi as jest.Mocked<typeof jobsApi>;
const offers = offersApi as jest.Mocked<typeof offersApi>;
const chat = messagesApi as jest.Mocked<typeof messagesApi>;

const offer = (over: Partial<CustomerOffer> = {}): CustomerOffer => ({
  id: "Of000001",
  etaMinutes: null,
  offeredAt: "2026-12-10T10:00:00+08:00",
  handyman: { username: "sam_the_plumber", licenceType: "PUB", nameChecked: true, jobsCompleted: 12, rating: { average: 4.6, count: 12 } },
  quote: { id: "Qt000001", totalCents: 8500 },
  unreadMessages: 0,
  ...over,
});
const openJob = async (job = customerJob({ offerCount: 1 })) => {
  jobs.get.mockResolvedValue(job);
  await renderRouter(appRoutes, { initialUrl: "/job/Jb12abCD" });
  await screen.findByRole("header", { name: /job$/ });
};

beforeEach(async () => {
  jest.clearAllMocks();
  Object.values(auth).forEach((f) => f.mockReset());
  [jobs, offers, chat].forEach((api) => Object.values(api).forEach((f) => (f as jest.Mock).mockReset()));
  auth.listAddresses.mockResolvedValue([]);
  offers.list.mockResolvedValue([offer()]);
  await tokenStore.set("refresh-1");
  auth.refresh.mockResolvedValue(tokens());
});

describe("job page with offers", () => {
  it("shows the card, the Offers section and the offer, and keeps the waiting info", async () => {
    await openJob(customerJob({ offerCount: 2, openSince: new Date().toISOString(), eligibleHandymen: 8 }));
    expect(screen.getByText("2 offers to review")).toBeOnTheScreen();
    expect(await screen.findByText("sam_the_plumber")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Review offers" })).toBeOnTheScreen();
    expect(screen.getByText("8 plumbers can see your job")).toBeOnTheScreen();
    expect(offers.list).toHaveBeenCalledWith("Jb12abCD", "access-1", expect.anything());
  });

  it("flag off (no offerCount): nothing about offers, and no offers call", async () => {
    await openJob(customerJob());
    expect(screen.getByText("Waiting for a plumber")).toBeOnTheScreen();
    expect(screen.queryByText("Offers")).toBeNull();
    expect(screen.queryByRole("button", { name: "Review offers" })).toBeNull();
    expect(offers.list).not.toHaveBeenCalled();
  });

  it("offers on but none yet: waiting for offers, no Offers section", async () => {
    await openJob(customerJob({ offerCount: 0 }));
    expect(screen.getByText("Waiting for offers")).toBeOnTheScreen();
    expect(offers.list).not.toHaveBeenCalled();
  });

  it("no offers UI once the job is not open", async () => {
    await openJob(customerJob({ status: "ACCEPTED", offerCount: null }));
    expect(screen.queryByText("Offers")).toBeNull();
    expect(offers.list).not.toHaveBeenCalled();
  });

  it("says why the job can't be edited while offers wait, and hides the pencils", async () => {
    await openJob();
    await screen.findByText("sam_the_plumber");
    expect(screen.getByText(/decline all the offers first/i)).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Edit /)).toBeNull();
    expect(screen.getByRole("button", { name: "Cancel job" })).toBeOnTheScreen();
  });

  it("without offers the pencils are there as before", async () => {
    await openJob(customerJob({ offerCount: 0 }));
    expect(screen.getByLabelText("Edit the problem")).toBeOnTheScreen();
    expect(screen.queryByText(/decline all the offers first/i)).toBeNull();
  });

  it("shows plain words if an edit still comes back job_has_offers", async () => {
    jobs.get.mockResolvedValue(customerJob({ offerCount: 0 }));
    jobs.options.mockResolvedValue({ callOutFeeCents: 100, currency: "SGD", timeSlots: [], dates: [], descriptionMin: 1, descriptionMax: 1000, maxPhotos: 3, photoMaxBytes: 1, urgentExpiryHours: 24, sameDayLeadMinutes: 60 });
    jobs.update.mockRejectedValue(new ApiError(409, "job_has_offers", "raw"));
    await renderRouter(appRoutes, { initialUrl: "/job/Jb12abCD" });
    await fireEvent.press(await screen.findByLabelText("Edit the problem"));
    await fireEvent.press(await screen.findByRole("button", { name: "Save" }));
    expect(await screen.findByText(/Decline all the offers to change it/)).toBeOnTheScreen();
  });

  it("choosing refetches nothing itself: the job answered becomes the page", async () => {
    offers.choose.mockResolvedValue(customerJob({ status: "ACCEPTED" }));
    await openJob();
    await fireEvent.press(await screen.findByRole("button", { name: "Choose sam_the_plumber" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Yes, choose" })).toBeEnabled(), { timeout: CONFIRM_ARM_MS * 4 });
    await fireEvent.press(screen.getByRole("button", { name: "Yes, choose" }));
    expect(await screen.findByText("Your plumber accepted")).toBeOnTheScreen();
    expect(screen.queryByText("sam_the_plumber")).toBeNull();
  });
});

describe("offer chat", () => {
  const url = "/job/Jb12abCD/offers/Of000001";
  const open = async () => {
    await renderRouter(appRoutes, { initialUrl: url });
    await screen.findByRole("header", { name: "Messages" });
  };
  const page = (canSend = true) => ({ canSend, replace: true, messages: [{ id: "Ms000001", mine: false, body: "I can come at 10", at: "2026-12-10T10:00:00+08:00" }] });

  it("opens from the offer's Message button and reads that offer's thread, not the job chat", async () => {
    offers.messages.mockResolvedValue(page());
    await openJob();
    await fireEvent.press(await screen.findByRole("button", { name: "Message sam_the_plumber" }));
    expect(await screen.findByText("I can come at 10")).toBeOnTheScreen();
    expect(offers.messages).toHaveBeenCalledWith("Jb12abCD", "Of000001", undefined, "access-1", expect.anything());
    expect(chat.list).not.toHaveBeenCalled();
    expect(screen.getByText(/You haven’t chosen anyone yet/)).toBeOnTheScreen();
    expect(screen.getByText(/leave out phone numbers and addresses/)).toBeOnTheScreen();
  });

  it("sends through the offer's route", async () => {
    offers.messages.mockResolvedValue({ canSend: true, replace: true, messages: [] });
    offers.send.mockResolvedValue({ id: "Ms000002", mine: true, body: "Hello", at: "2026-12-10T10:01:00+08:00" });
    await open();
    await fireEvent.changeText(await screen.findByLabelText("Message"), " Hello ");
    await fireEvent.press(screen.getByRole("button", { name: "Send" }));
    expect(offers.send).toHaveBeenCalledWith("Jb12abCD", "Of000001", "Hello", "access-1");
    expect(chat.send).not.toHaveBeenCalled();
    expect(await screen.findByText("Hello")).toBeOnTheScreen();
  });

  it("is read only when it can't be sent to", async () => {
    offers.messages.mockResolvedValue(page(false));
    await open();
    expect(await screen.findByText("This chat is closed")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Send" })).toBeNull();
    expect(screen.getByText("I can come at 10")).toBeOnTheScreen();
  });

  it("says in plain words when the chat closed under a send (chat_closed)", async () => {
    offers.messages.mockResolvedValue({ canSend: true, replace: true, messages: [] });
    offers.send.mockRejectedValue(new ApiError(409, "chat_closed", "raw"));
    await open();
    await fireEvent.changeText(await screen.findByLabelText("Message"), "Hi");
    await fireEvent.press(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("This chat has closed, so your message wasn’t sent.")).toBeOnTheScreen();
  });
});

describe("opened from an offer notice", () => {
  it("scrolls to the offers once they are laid out", async () => {
    jobs.get.mockResolvedValue(customerJob({ offerCount: 1 }));
    await renderRouter(appRoutes, { initialUrl: "/job/Jb12abCD?to=offers" });
    expect(await screen.findByText("sam_the_plumber")).toBeOnTheScreen();
  });
});

describe("a message notice from before anyone was chosen", () => {
  const messageNotice = { kind: "JOB" as const, id: "Nt000001", type: "MESSAGE" as const, jobId: "Jb12abCD", trade: "PLUMBER" as const, side: "CUSTOMER" as const, by: "HANDYMAN" as const, reasonCode: null, at: "2026-12-10T10:00:00+08:00", read: false };

  it("opens the empty job chat, which points to the offers and goes there", async () => {
    (notificationsApi.list as jest.Mock).mockResolvedValue({ unread: 1, items: [messageNotice] });
    chat.list.mockResolvedValue({ canSend: false, replace: true, messages: [] });
    jobs.get.mockResolvedValue(customerJob({ offerCount: 1 }));
    await renderRouter(appRoutes, { initialUrl: "/notifications" });
    await fireEvent.press(await screen.findByText("New message from your plumber"));
    await fireEvent.press(await screen.findByRole("button", { name: "See your offers" }));
    expect(await screen.findByText("sam_the_plumber")).toBeOnTheScreen();
    expect(offers.list).toHaveBeenCalled();
  });

  it("an assigned job's chat with messages is untouched", async () => {
    chat.list.mockResolvedValue({ canSend: false, replace: true, messages: [{ id: "Ms000001", mine: false, body: "Done", at: "2026-12-10T10:00:00+08:00" }] });
    await renderRouter(appRoutes, { initialUrl: "/job/Jb12abCD/messages" });
    expect(await screen.findByText("Done")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "See your offers" })).toBeNull();
  });

  it("a 404 from the job chat gets the same way out", async () => {
    chat.list.mockRejectedValue(new ApiError(404, "entity_not_found", "gone"));
    jobs.get.mockResolvedValue(customerJob({ offerCount: 1 }));
    await renderRouter(appRoutes, { initialUrl: "/job/Jb12abCD/messages" });
    expect(await screen.findByRole("button", { name: "See your offers" })).toBeOnTheScreen();
  });
});

describe("editing closes when offers arrive", () => {
  it("closes an open editor and says the job changed", async () => {
    jobs.get.mockResolvedValueOnce(customerJob({ offerCount: 0 })).mockResolvedValue(customerJob({ offerCount: 1 }));
    jobs.options.mockResolvedValue({ callOutFeeCents: 100, currency: "SGD", timeSlots: [], dates: [], descriptionMin: 1, descriptionMax: 1000, maxPhotos: 3, photoMaxBytes: 1, urgentExpiryHours: 24, sameDayLeadMinutes: 60 });
    await renderRouter(appRoutes, { initialUrl: "/job/Jb12abCD" });
    await fireEvent.press(await screen.findByLabelText("Edit the problem"));
    await screen.findByLabelText("Describe the problem");
    // The live signal / poll brings the new count.
    const { act } = jest.requireActual("@testing-library/react-native");
    await act(async () => {
      await jest.advanceTimersByTimeAsync(10_000);
    });
    expect(await screen.findByText("The job changed")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Describe the problem")).toBeNull();
  });
});
