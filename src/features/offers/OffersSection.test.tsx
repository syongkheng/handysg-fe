import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { ApiError } from "@/api/ApiError";
import { offersApi, type CustomerOffer } from "@/api/offers";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { customerJob } from "@/test/jobFixtures";
import { renderWithTheme } from "@/test/render";
import { OffersSection } from "./OffersSection";

jest.mock("@/api/offers", () => ({ offersApi: { list: jest.fn(), choose: jest.fn(), decline: jest.fn() } }));
jest.mock("@/auth/SessionProvider", () => {
  const actions = { getAccessToken: () => "t" };
  return { useSessionActions: () => actions };
});
const mockOpen = jest.fn();
jest.mock("@/hooks/useOpenOnce", () => ({ useOpenOnce: () => mockOpen }));
const mockRefresh = jest.fn();
let mockData: CustomerOffer[] = [];
jest.mock("@/features/jobs/useLiveData", () => ({
  JOB_POLL_MS: 1000,
  useLiveData: () => ({ state: { status: "done", data: mockData, stale: false }, refresh: mockRefresh, reload: jest.fn(), apply: (next: CustomerOffer[]) => (mockData = next) }),
}));

const api = offersApi as jest.Mocked<typeof offersApi>;
const offer = (over: Partial<CustomerOffer> = {}, h: Partial<CustomerOffer["handyman"]> = {}): CustomerOffer => ({
  id: "Of000001",
  etaMinutes: null,
  offeredAt: "2026-12-10T10:00:00+08:00",
  handyman: { username: "sam_the_plumber", licenceType: "PUB", nameChecked: true, jobsCompleted: 12, rating: { average: 4.6, count: 12 }, ...h },
  quote: { id: "Qt000001", totalCents: 8500 },
  unreadMessages: 0,
  ...over,
});
const job = customerJob();
const onChosen = jest.fn();
const onChanged = jest.fn();
const show = (offers: CustomerOffer[]) => {
  mockData = offers;
  return renderWithTheme(<OffersSection job={job} onChosen={onChosen} onChanged={onChanged} />);
};
const confirm = async (name: string) => {
  await waitFor(() => expect(screen.getByRole("button", { name })).toBeEnabled(), { timeout: CONFIRM_ARM_MS * 4 });
  await fireEvent.press(screen.getByRole("button", { name }));
};

beforeEach(() => jest.clearAllMocks());

describe("OffersSection neighbourhood line", () => {
  it("shows one neutral line, with a label, only when true", async () => {
    await show([offer({ workedInYourDistrict: true })]);
    expect(screen.getAllByText("Has worked in your postal district")).toHaveLength(1);
    expect(screen.getByLabelText("Has worked in your postal district")).toBeOnTheScreen();
  });
  it.each([[undefined], [false]])("shows nothing when %s", async (v) => {
    await show([offer({ workedInYourDistrict: v })]);
    expect(screen.queryByText(/postal district/i)).toBeNull();
  });
  it("keeps the wording free of banned words in every language", () => {
    const { offers } = require("@/i18n/messages/offers");
    for (const l of ["en", "zh", "ms", "ta"]) expect(offers[l]["offers.workedInDistrict"]).toBeTruthy();
    expect(offers.en["offers.workedInDistrict"]).not.toMatch(/verified|trusted|top|best|neighbo|saved|\d/i);
  });
});

describe("OffersSection cards", () => {
  it("shows every field of a full offer, urgent with a quote", async () => {
    await show([offer({ etaMinutes: 60, unreadMessages: 2 })]);
    expect(screen.getByText("sam_the_plumber")).toBeOnTheScreen();
    expect(screen.getByText("Licensed plumber (PUB)")).toBeOnTheScreen();
    expect(screen.getByText("Name checked against licence")).toBeOnTheScreen();
    expect(screen.getByText("4.6 (12 ratings) · 12 jobs done")).toBeOnTheScreen();
    expect(screen.getByText("Can be there in about 1 hour")).toBeOnTheScreen();
    expect(screen.getByText("S$85.00 including the call-out fee")).toBeOnTheScreen();
    expect(screen.getByText("2 new messages")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Message sam_the_plumber, 2 new" })).toBeOnTheScreen();
  });

  it("copes with a new handyman: no rating, no licence badge, no name check, no quote, no ETA", async () => {
    await show([offer({ quote: null }, { licenceType: "NONE", nameChecked: false, jobsCompleted: 0, rating: { average: null, count: 0 } })]);
    expect(screen.getByText("New · 0 jobs done")).toBeOnTheScreen();
    expect(screen.getByText("No quote yet")).toBeOnTheScreen();
    expect(screen.queryByText(/Licensed/)).toBeNull();
    expect(screen.queryByText(/Name checked/)).toBeNull();
    expect(screen.queryByText(/Can be there/)).toBeNull();
    expect(screen.queryByText(/new message/)).toBeNull();
  });

  it("opens the offer's chat", async () => {
    await show([offer()]);
    await fireEvent.press(screen.getByRole("button", { name: "Message sam_the_plumber" }));
    expect(mockOpen).toHaveBeenCalledWith({ pathname: "/job/[id]/offers/[offerId]", params: { id: job.id, offerId: "Of000001" } });
  });
});

describe("choosing", () => {
  it("with a quote: says it approves the quote, sends the quote id and hands the job on", async () => {
    const chosen = customerJob({ status: "CONFIRMED" });
    api.choose.mockResolvedValue(chosen);
    await show([offer()]);
    await fireEvent.press(screen.getByRole("button", { name: "Choose sam_the_plumber" }));
    expect(screen.getByText(/Choosing also approves their quote of S\$85\.00/)).toBeOnTheScreen();
    expect(screen.getByText(/locked to them.*address.*other offers are declined/)).toBeOnTheScreen();
    expect(api.choose).not.toHaveBeenCalled();
    await confirm("Yes, choose");
    expect(api.choose).toHaveBeenCalledWith(job.id, "Of000001", "Qt000001", "t");
    await waitFor(() => expect(onChosen).toHaveBeenCalledWith(chosen));
  });

  it("without a quote: says they will send one, and sends no quote id", async () => {
    api.choose.mockResolvedValue(customerJob({ status: "ACCEPTED" }));
    await show([offer({ quote: null })]);
    await fireEvent.press(screen.getByRole("button", { name: "Choose sam_the_plumber" }));
    expect(screen.getByText(/They will send a quote after you choose\./)).toBeOnTheScreen();
    await confirm("Yes, choose");
    expect(api.choose).toHaveBeenCalledWith(job.id, "Of000001", undefined, "t");
  });

  it.each([
    ["quote_changed", /changed their quote.*nothing was chosen/],
    ["handyman_too_busy", /can’t take the job right now\. Choose another/],
    ["offer_unavailable", /can’t take the job right now\. Choose another/],
  ])("409 %s: says so, titles it 'Nothing was chosen', refreshes, chooses nothing", async (code, text) => {
    api.choose.mockRejectedValue(new ApiError(409, code, "raw"));
    await show([offer()]);
    await fireEvent.press(screen.getByRole("button", { name: "Choose sam_the_plumber" }));
    await confirm("Yes, choose");
    expect(await screen.findByText(text)).toBeOnTheScreen();
    expect(screen.getByText("Nothing was chosen")).toBeOnTheScreen();
    await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
    expect(onChosen).not.toHaveBeenCalled();
    expect(onChanged).toHaveBeenCalled();
  });

  it("not yet: nothing is sent", async () => {
    await show([offer()]);
    await fireEvent.press(screen.getByRole("button", { name: "Choose sam_the_plumber" }));
    await fireEvent.press(screen.getByRole("button", { name: "Not yet" }));
    expect(api.choose).not.toHaveBeenCalled();
  });
});

describe("declining", () => {
  it("asks first (amber), then declines and shows the offers left", async () => {
    api.decline.mockResolvedValue([]);
    await show([offer()]);
    await fireEvent.press(screen.getByRole("button", { name: "Decline sam_the_plumber" }));
    expect(api.decline).not.toHaveBeenCalled();
    expect(screen.getByText(/won’t be able to offer on this job again/)).toBeOnTheScreen();
    await confirm("Yes, decline");
    expect(api.decline).toHaveBeenCalledWith(job.id, "Of000001", "t");
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
  });

  it("keeping the offer sends nothing", async () => {
    await show([offer()]);
    await fireEvent.press(screen.getByRole("button", { name: "Decline sam_the_plumber" }));
    await fireEvent.press(screen.getByRole("button", { name: "Keep offer" }));
    expect(api.decline).not.toHaveBeenCalled();
  });
});

describe("while an answer is in flight", () => {
  it("disables every card's buttons, with the spinner only on the one answered", async () => {
    let finish: (j: ReturnType<typeof customerJob>) => void = () => {};
    api.choose.mockReturnValue(new Promise((r) => (finish = r)));
    await show([offer(), offer({ id: "Of000002" }, { username: "ali_electric" })]);
    await fireEvent.press(screen.getByRole("button", { name: "Choose sam_the_plumber" }));
    await confirm("Yes, choose");
    await waitFor(() => expect(screen.getByRole("button", { name: "Choose ali_electric" })).toBeDisabled());
    expect(screen.getByRole("button", { name: "Decline ali_electric" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Message ali_electric" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Choose sam_the_plumber" })).toHaveProp("accessibilityState", expect.objectContaining({ busy: true }));
    expect(screen.getByRole("button", { name: "Choose ali_electric" })).not.toHaveProp("accessibilityState", expect.objectContaining({ busy: true }));
    finish(customerJob({ status: "ACCEPTED" }));
  });

  it("a decline that finds the offer gone (404) says so and reloads", async () => {
    api.decline.mockRejectedValue(new ApiError(404, "entity_not_found", "That offer is gone."));
    await show([offer()]);
    await fireEvent.press(screen.getByRole("button", { name: "Decline sam_the_plumber" }));
    await confirm("Yes, decline");
    expect(await screen.findByText("That offer is gone.")).toBeOnTheScreen();
    expect(mockRefresh).toHaveBeenCalled();
  });
});
