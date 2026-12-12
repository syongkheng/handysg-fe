import { ApiError } from "./ApiError";

// The setup file replaces the module with a mock; these tests check the real one.
const { supportApi } = jest.requireActual<typeof import("./support")>("./support");

const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});
const respond = (status: number, data: unknown) => fetchMock.mockResolvedValueOnce({ ok: status >= 200 && status < 300, status, json: async () => ({ code: status, status: "x", data }) });
const call = () => {
  const [url, init] = fetchMock.mock.calls[0];
  return { url, method: init.method, body: init.body === undefined ? undefined : JSON.parse(init.body) };
};

describe("supportApi", () => {
  it("options: a 404 (flag off or an older server) is null, other errors still throw", async () => {
    respond(404, { code: "support_disabled", message: "Not found" });
    await expect(supportApi.options("tok")).resolves.toBeNull();
    fetchMock.mockReset();
    respond(500, { code: "server_error", message: "Oops" });
    await expect(supportApi.options("tok")).rejects.toBeInstanceOf(ApiError);
  });

  it("create sends the category, text and the job only when there is one", async () => {
    respond(201, {});
    await supportApi.create({ category: "PAYMENT_RECORD", jobId: "Jb12abCD", text: "Hello" }, "tok");
    expect(call()).toMatchObject({ url: "http://api.test/support", method: "POST", body: { category: "PAYMENT_RECORD", jobId: "Jb12abCD", text: "Hello" } });
    fetchMock.mockReset();
    respond(201, {});
    await supportApi.create({ category: "OTHER", text: "Hi" }, "tok");
    expect(call().body).toEqual({ category: "OTHER", text: "Hi" });
  });

  it("send, close and the notices use the request's own paths", async () => {
    respond(201, {});
    await supportApi.send("Sr12abCD", "More", "tok");
    expect(call()).toMatchObject({ url: "http://api.test/support/Sr12abCD/messages", method: "POST", body: { text: "More" } });
    fetchMock.mockReset();
    respond(200, {});
    await supportApi.close("Sr12abCD", "tok");
    expect(call()).toMatchObject({ url: "http://api.test/support/Sr12abCD/close", method: "POST" });
    fetchMock.mockReset();
    respond(200, { unread: 0 });
    await supportApi.markRead(["Nt000001"], "tok");
    expect(call()).toMatchObject({ url: "http://api.test/support/notices/read", body: { ids: ["Nt000001"] } });
    fetchMock.mockReset();
    respond(404, { code: "support_disabled", message: "Not found" });
    await expect(supportApi.notices("tok")).resolves.toBeNull();
  });
});
