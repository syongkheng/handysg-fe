import { handymanJobsApi } from "./handymanJobs";

const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => ({ code: 200, status: "x", data: {} }) });
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

const call = () => {
  const [url, init] = fetchMock.mock.calls[0];
  return { url, method: init.method, body: init.body === undefined ? undefined : JSON.parse(init.body), headers: init.headers };
};
const BASE = "http://api.test/handyman/jobs";

describe("handymanJobsApi", () => {
  it.each([
    ["available", () => handymanJobsApi.available("tok"), `${BASE}/available`],
    ["list", () => handymanJobsApi.list("tok"), BASE],
    ["get", () => handymanJobsApi.get("a/b", "tok"), `${BASE}/a%2Fb`],
  ])("%s: GET with the token", async (_name, run, url) => {
    await run();
    expect(call()).toMatchObject({ url, method: "GET" });
    expect(call().headers.Authorization).toBe("Bearer tok");
  });

  it.each([
    ["accept", () => handymanJobsApi.accept("J1", "tok"), "accept", undefined],
    ["pass", () => handymanJobsApi.pass("J1", "tok"), "pass", undefined],
    ["quote", () => handymanJobsApi.quote("J1", { labourCents: 100, partsCents: 0 }, "tok"), "quote", { labourCents: 100, partsCents: 0 }],
    ["onTheWay with an estimate", () => handymanJobsApi.onTheWay("J1", 30, "tok"), "on-the-way", { etaMinutes: 30 }],
    ["onTheWay without", () => handymanJobsApi.onTheWay("J1", undefined, "tok"), "on-the-way", {}],
    ["arrived", () => handymanJobsApi.arrived("J1", "tok"), "arrived", undefined],
    ["start", () => handymanJobsApi.start("J1", "tok"), "start", undefined],
    ["done", () => handymanJobsApi.done("J1", "tok"), "done", undefined],
    ["release", () => handymanJobsApi.release("J1", "TOO_FAR", undefined, "tok"), "release", { reasonCode: "TOO_FAR" }],
    ["release with a note", () => handymanJobsApi.release("J1", "OTHER", "Van broke down", "tok"), "release", { reasonCode: "OTHER", note: "Van broke down" }],
  ])("%s", async (_name, run, path, body) => {
    await run();
    expect(call()).toMatchObject({ url: `${BASE}/J1/${path}`, method: "POST", body });
  });
});

describe("handymanJobsApi offers", () => {
  it("offer: POST with the estimate, or an empty body", async () => {
    await handymanJobsApi.offer("J1", 90, "tok");
    expect(call()).toMatchObject({ url: `${BASE}/J1/offer`, method: "POST", body: { etaMinutes: 90 } });
    fetchMock.mockClear();
    await handymanJobsApi.offer("J1", undefined, "tok");
    expect(call()).toMatchObject({ url: `${BASE}/J1/offer`, method: "POST", body: {} });
  });

  it("withdrawOffer: DELETE", async () => {
    await handymanJobsApi.withdrawOffer("J1", "tok");
    expect(call()).toMatchObject({ url: `${BASE}/J1/offer`, method: "DELETE" });
  });

  it("offerQuote: POST to the offer's quote route", async () => {
    await handymanJobsApi.offerQuote("J1", { labourCents: 100, partsCents: 0 }, "tok");
    expect(call()).toMatchObject({ url: `${BASE}/J1/offer/quote`, method: "POST", body: { labourCents: 100, partsCents: 0 } });
  });

  it("offers: GET, and null when the server has offers off", async () => {
    await handymanJobsApi.offers("tok");
    expect(call()).toMatchObject({ url: "http://api.test/handyman/offers", method: "GET" });
    fetchMock.mockResolvedValue({ ok: false, status: 404, json: async () => ({ code: 404, status: "offers_disabled", message: "off" }) });
    await expect(handymanJobsApi.offers("tok")).resolves.toBeNull();
  });
});
