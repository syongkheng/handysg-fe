import { ApiError } from "./ApiError";

// The setup file replaces the module with a mock; these tests check the real one.
const { statementsApi } = jest.requireActual<typeof import("./statements")>("./statements");

const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});
const respond = (status: number, data: unknown) => fetchMock.mockResolvedValueOnce({ ok: status >= 200 && status < 300, status, json: async () => ({ code: status, status: "x", data }) });
const call = () => {
  const [url, init] = fetchMock.mock.calls[0];
  return { url, method: init.method, body: init.body === undefined ? undefined : JSON.parse(init.body), headers: init.headers };
};

describe("statementsApi", () => {
  it("list: the customer's and the handyman's own paths, with the page marker", async () => {
    respond(200, { items: [], next: null });
    await expect(statementsApi.list("CUSTOMER", "tok")).resolves.toEqual({ items: [], next: null });
    expect(call()).toMatchObject({ url: "http://api.test/statements", method: "GET" });
    fetchMock.mockReset();
    respond(200, { items: [], next: null });
    await statementsApi.list("HANDYMAN", "tok", "Jb12abCD");
    expect(call()).toMatchObject({ url: "http://api.test/handyman/statements?after=Jb12abCD", method: "GET" });
  });

  it("list: any 404 (flag off, or an older server) is null, other errors still throw", async () => {
    respond(404, { code: "statements_disabled", message: "Not found" });
    await expect(statementsApi.list("CUSTOMER", "tok")).resolves.toBeNull();
    fetchMock.mockReset();
    respond(500, { code: "server_error", message: "Oops" });
    await expect(statementsApi.list("CUSTOMER", "tok")).rejects.toBeInstanceOf(ApiError);
  });

  it("get: GET the job's statement on each side", async () => {
    respond(200, { jobId: "Jb12abCD" });
    await statementsApi.get("CUSTOMER", "Jb12abCD", "tok");
    expect(call()).toMatchObject({ url: "http://api.test/jobs/Jb12abCD/statement", method: "GET" });
    fetchMock.mockReset();
    respond(200, { jobId: "Jb12abCD" });
    await statementsApi.get("HANDYMAN", "Jb12abCD", "tok");
    expect(call()).toMatchObject({ url: "http://api.test/handyman/jobs/Jb12abCD/statement" });
  });

  it("put: sends exactly amountCents, method and paidOn", async () => {
    respond(200, { jobId: "Jb12abCD" });
    await statementsApi.put("CUSTOMER", "Jb12abCD", { amountCents: 4550, method: "PAYNOW", paidOn: "2026-01-15" }, "tok");
    expect(call()).toMatchObject({ url: "http://api.test/jobs/Jb12abCD/payment", method: "PUT", body: { amountCents: 4550, method: "PAYNOW", paidOn: "2026-01-15" } });
    fetchMock.mockReset();
    respond(200, { jobId: "Jb12abCD" });
    await statementsApi.put("HANDYMAN", "Jb12abCD", { amountCents: 100, method: "CASH", paidOn: "2026-01-15" }, "tok");
    expect(call().url).toBe("http://api.test/handyman/jobs/Jb12abCD/payment");
  });
});
