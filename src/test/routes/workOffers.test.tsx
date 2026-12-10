// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// The handyman side of offers: only when the server sends `offered` / `enoughOffers`.
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { ApiError } from "@/api/ApiError";
import { handymanJobsApi, type MyOffer } from "@/api/handymanJobs";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { availableJob, handymanJob, quote } from "@/test/jobFixtures";
import { resetWork, signInHandyman } from "@/test/workSetup";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());
const work = handymanJobsApi as jest.Mocked<typeof handymanJobsApi>;

const preview = (over = {}) => handymanJob({ status: "OPEN", acceptedAt: null, customer: null, address: null, actions: ["ACCEPT", "PASS"], ...over });
const press = async (name: string | RegExp) => fireEvent.press(await screen.findByRole("button", { name }));
const confirm = async (name: string) => {
  await waitFor(() => expect(screen.getByRole("button", { name })).toBeEnabled(), { timeout: CONFIRM_ARM_MS * 4 });
  await press(name);
};
const offerOf = (over: Partial<MyOffer> = {}): MyOffer => ({
  id: "Of000001",
  status: "ACTIVE",
  etaMinutes: null,
  offeredAt: "2026-12-10T10:00:00+08:00",
  jobStatus: "OPEN",
  job: availableJob({ id: "Jb12abCD", offered: true, enoughOffers: false }),
  quote: null,
  ...over,
});
const made = { id: "Of000001", status: "ACTIVE" as const, etaMinutes: null, offeredAt: "2026-12-10T10:00:00+08:00" };

beforeEach(async () => {
  await resetWork();
  await signInHandyman();
  work.get.mockResolvedValue(preview());
});

describe("the job page with offers off (keys absent)", () => {
  it("still accepts directly", async () => {
    await renderRouter(appRoutes, { initialUrl: "/work/Jb12abCD" });
    expect(await screen.findByRole("button", { name: "Accept job" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Offer to do this job" })).toBeNull();
    expect(screen.getByText("The address stays hidden until you accept.")).toBeOnTheScreen();
  });

  it("has no My offers section and does not ask for offers again", async () => {
    await renderRouter(appRoutes, { initialUrl: "/work" });
    await screen.findByRole("radio", { name: "Available" });
    expect(screen.queryByRole("radio", { name: /My offers/ })).toBeNull();
    expect(work.offers).toHaveBeenCalledTimes(1);
  });
});

describe("offering on a scheduled job", () => {
  const open = async (over = {}) => {
    work.get.mockResolvedValue(preview({ offered: false, enoughOffers: false, ...over }));
    await renderRouter(appRoutes, { initialUrl: "/work/Jb12abCD" });
    await screen.findByRole("button", { name: "Offer to do this job" });
  };

  it("replaces Accept; confirms first; sends no estimate; then shows the waiting state", async () => {
    work.offer.mockResolvedValue(made);
    await open();
    expect(screen.queryByRole("button", { name: "Accept job" })).toBeNull();
    expect(screen.queryByRole("radio", { name: "1 h" })).toBeNull();
    expect(screen.getByText("The address stays hidden until the customer chooses you.")).toBeOnTheScreen();
    await press("Offer to do this job");
    expect(work.offer).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Yes, offer" })).toBeDisabled();
    await confirm("Yes, offer");
    expect(work.offer).toHaveBeenCalledWith("Jb12abCD", undefined, "access-1");
    expect(await screen.findByText("You offered. Waiting for the customer.")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Offer to do this job" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Not for me" })).toBeNull();
  });

  it("'Not yet' offers nothing", async () => {
    await open();
    await press("Offer to do this job");
    await press("Not yet");
    expect(work.offer).not.toHaveBeenCalled();
  });

  it("with enough offers: disabled, plain reason, no counts", async () => {
    await open({ enoughOffers: true });
    expect(screen.getByRole("button", { name: "Offer to do this job" })).toBeDisabled();
    expect(screen.getByText("This job already has enough offers")).toBeOnTheScreen();
  });

  it.each([
    ["enough_offers", "This job already has enough offers. You can’t offer on it now."],
    ["too_many_open_offers", "You have as many offers waiting as HandySG allows. Withdraw one, or wait for an answer, then try again."],
    ["offer_withdrawn", "You withdrew your offer on this job, so you can’t offer on it again."],
    ["job_state_changed", "This offer has already been answered, so it can’t be changed."],
  ])("on %s, says it in plain words", async (code, message) => {
    work.offer.mockRejectedValue(new ApiError(409, code, "server words"));
    await open();
    await press("Offer to do this job");
    await confirm("Yes, offer");
    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(screen.getByText("Couldn’t send your offer")).toBeOnTheScreen();
  });

  it.each([
    ["job_taken", "The customer already chose a handyman for this job."],
    ["job_unavailable", "This job was cancelled, so there’s nothing to offer on."],
  ])("on %s, the job is no longer there", async (code) => {
    work.offer.mockRejectedValue(new ApiError(409, code, "gone"));
    await open();
    await press("Offer to do this job");
    await confirm("Yes, offer");
    expect(await screen.findByText("This job is no longer open")).toBeOnTheScreen();
  });

  it("on too many requests, asks to wait", async () => {
    work.offer.mockRejectedValue(new ApiError(429, "too_many_requests", "x"));
    await open();
    await press("Offer to do this job");
    await confirm("Yes, offer");
    expect(await screen.findByText(/a lot of offers in a short time/)).toBeOnTheScreen();
  });
});

describe("offering on an urgent job", () => {
  const open = async () => {
    work.get.mockResolvedValue(preview({ urgency: "URGENT", scheduledDate: null, timeSlot: null, offered: false, enoughOffers: false }));
    await renderRouter(appRoutes, { initialUrl: "/work/Jb12abCD" });
    await screen.findByRole("button", { name: "Offer to do this job" });
  };

  it("needs an estimate first, then sends it", async () => {
    work.offer.mockResolvedValue({ ...made, etaMinutes: 90 });
    await open();
    expect(screen.getByRole("button", { name: "Offer to do this job" })).toBeDisabled();
    expect(screen.getByText("Choose when you can get there first.")).toBeOnTheScreen();
    for (const label of ["30 min", "1 h", "1.5 h", "2 h", "3 h"]) expect(screen.getByRole("radio", { name: label })).toBeOnTheScreen();
    fireEvent.press(screen.getByRole("radio", { name: "1.5 h" }));
    await press("Offer to do this job");
    expect(screen.getByText(/in about 1\.5 h/)).toBeOnTheScreen();
    await confirm("Yes, offer");
    expect(work.offer).toHaveBeenCalledWith("Jb12abCD", 90, "access-1");
    expect(await screen.findByText(/You said you can be there in about 1\.5 h/)).toBeOnTheScreen();
  });
});

describe("withdrawing an offer", () => {
  beforeEach(() => work.get.mockResolvedValue(preview({ offered: true, enoughOffers: false, offer: made })));

  it("is a warning action that confirms, and says it is final", async () => {
    work.withdrawOffer.mockResolvedValue({ withdrawn: true });
    await renderRouter(appRoutes, { initialUrl: "/work/Jb12abCD" });
    expect(await screen.findByText("You offered. Waiting for the customer.")).toBeOnTheScreen();
    await press("Withdraw offer");
    expect(work.withdrawOffer).not.toHaveBeenCalled();
    expect(screen.getByText("The customer won’t see your offer any more, and you can’t offer on this job again.")).toBeOnTheScreen();
    await press("Keep offer");
    expect(work.withdrawOffer).not.toHaveBeenCalled();
    await press("Withdraw offer");
    await confirm("Yes, withdraw");
    expect(work.withdrawOffer).toHaveBeenCalledWith("Jb12abCD", "access-1");
    expect(await screen.findByText("You withdrew your offer")).toBeOnTheScreen();
  });

  it("on job_state_changed says the offer was already answered", async () => {
    work.withdrawOffer.mockRejectedValue(new ApiError(409, "job_state_changed", "x"));
    await renderRouter(appRoutes, { initialUrl: "/work/Jb12abCD" });
    await screen.findByText("You offered. Waiting for the customer.");
    await press("Withdraw offer");
    await confirm("Yes, withdraw");
    expect(await screen.findByText("This offer has already been answered, so it can’t be changed.")).toBeOnTheScreen();
  });
});

describe("a closed offer on the preview", () => {
  it.each([
    ["WITHDRAWN", "You withdrew your offer. You can’t offer on this job again."],
    ["DECLINED", "The customer declined your offer."],
    ["NOT_CHOSEN", "The customer chose another handyman."],
  ])("%s: a plain note and no offer button", async (status, note) => {
    work.get.mockResolvedValue(preview({ offered: false, enoughOffers: false, offer: { ...made, status } }));
    await renderRouter(appRoutes, { initialUrl: "/work/Jb12abCD" });
    expect(await screen.findByText(note)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Offer to do this job" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Withdraw offer" })).toBeNull();
  });
});

describe("the Available list with offers on", () => {
  it("marks a job that already has enough offers", async () => {
    work.available.mockResolvedValue({ approvedTrades: ["PLUMBER"], jobs: [availableJob({ offered: false, enoughOffers: true })] });
    await renderRouter(appRoutes, { initialUrl: "/work" });
    expect(await screen.findByText("Enough offers")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: /This job already has enough offers/ })).toBeOnTheScreen();
  });
});

describe("My offers", () => {
  const open = async (offers: MyOffer[]) => {
    work.offers.mockResolvedValue(offers);
    await renderRouter(appRoutes, { initialUrl: "/work?view=offers" });
  };

  it("keeps the chip while selected even if offers turn off", async () => {
    work.offers.mockResolvedValue(null);
    await renderRouter(appRoutes, { initialUrl: "/work?view=offers" });
    expect(await screen.findByRole("radio", { name: "My offers" })).toBeOnTheScreen();
  });

  it("with none yet, says so and has no number", async () => {
    await open([]);
    expect(await screen.findByText("No offers yet")).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "My offers" })).toBeOnTheScreen();
  });

  it("shows waiting offers without an address, with the estimate and quote state; the number counts only waiting ones", async () => {
    await open([
      offerOf({ etaMinutes: 60, job: availableJob({ id: "Jb12abCD", urgency: "URGENT", scheduledDate: null, timeSlot: null }) }),
      offerOf({ id: "Of000002", job: availableJob({ id: "Jb2222AA", description: "Dripping tap" }), quote: quote({ totalCents: 12050 }) }),
      offerOf({ id: "Of000003", status: "NOT_CHOSEN", job: availableJob({ id: "Jb3333BB", description: "Old job" }) }),
    ]);
    expect(await screen.findByRole("radio", { name: "My offers (2)" })).toBeOnTheScreen();
    expect(screen.getAllByText("Waiting for the customer").length).toBeGreaterThanOrEqual(3);
    expect(screen.getByText("You said you can be there in about 1 h.")).toBeOnTheScreen();
    expect(screen.getByText("No quote yet")).toBeOnTheScreen();
    expect(screen.getByText("Your quote: S$120.50")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: /^Send quote for Leaking pipe/ })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Change quote for Dripping tap" })).toBeOnTheScreen();
    expect(screen.queryByText(/ANG MO KIO AVENUE/)).toBeNull();
    // Closed ones are folded away.
    expect(screen.queryByText("Old job")).toBeNull();
  });

  it("folds closed offers under Past offers with their outcome", async () => {
    await open([
      offerOf({ id: "Of2", status: "NOT_CHOSEN", job: availableJob({ id: "Jb2222AA", description: "First old" }) }),
      offerOf({ id: "Of3", status: "DECLINED", job: availableJob({ id: "Jb3333BB", description: "Second old" }) }),
      offerOf({ id: "Of4", status: "WITHDRAWN", job: availableJob({ id: "Jb4444CC", description: "Third old" }) }),
    ]);
    await press("Past offers (3)");
    expect(await screen.findByText("Not chosen")).toBeOnTheScreen();
    expect(screen.getByText("Declined by the customer")).toBeOnTheScreen();
    expect(screen.getByText("Withdrawn")).toBeOnTheScreen();
    expect(screen.queryByRole("radio", { name: /My offers \(/ })).toBeNull();
  });

  it("withdraws a waiting offer after a warning confirm, then asks again", async () => {
    work.withdrawOffer.mockResolvedValue({ withdrawn: true });
    await open([offerOf()]);
    await press(/^Withdraw offer for Leaking pipe/);
    expect(work.withdrawOffer).not.toHaveBeenCalled();
    await confirm("Yes, withdraw");
    expect(work.withdrawOffer).toHaveBeenCalledWith("Jb12abCD", "access-1");
    await waitFor(() => expect(work.offers.mock.calls.length).toBeGreaterThan(1));
  });

  it("sends a quote on an offer to the offer's endpoint, not the job's", async () => {
    work.offerQuote.mockResolvedValue(quote());
    await open([offerOf()]);
    await press(/^Send quote for Leaking pipe/);
    fireEvent.changeText(await screen.findByLabelText("Labour (S$)"), "80");
    await press("Send quote");
    await confirm("Yes, send quote");
    expect(work.offerQuote).toHaveBeenCalledWith("Jb12abCD", { labourCents: 8000, partsCents: 0 }, "access-1");
    expect(work.quote).not.toHaveBeenCalled();
    expect((await screen.findAllByText("Waiting for the customer")).length).toBeGreaterThan(0);
  });

  it("says in plain words when the quote can't be sent", async () => {
    work.offerQuote.mockRejectedValue(new ApiError(409, "job_taken", "x"));
    await open([offerOf()]);
    await press(/^Send quote for Leaking pipe/);
    fireEvent.changeText(await screen.findByLabelText("Labour (S$)"), "80");
    await press("Send quote");
    await confirm("Yes, send quote");
    expect(await screen.findByText("The customer already chose a handyman for this job.")).toBeOnTheScreen();
    });

  it("a chosen offer opens the normal job page", async () => {
    await open([offerOf({ status: "CHOSEN", job: availableJob({ id: "Jb12abCD" }) })]);
    await press("Past offers (1)");
    await press(/^Open job/);
    await waitFor(() => expect(screen).toHavePathname("/work/Jb12abCD"));
  });
});
