const { adminSupportApi } = jest.requireActual<typeof import("./adminSupport")>("./adminSupport");

const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});
const respond = (data: unknown) => fetchMock.mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ code: 200, status: "x", data }) });
const call = () => {
  const [url, init] = fetchMock.mock.calls[0];
  return { url, method: init.method, body: init.body === undefined ? undefined : JSON.parse(init.body) };
};

describe("adminSupportApi", () => {
  it("uses the admin paths: list by status, view, reply, close", async () => {
    respond({ warningKey: "X", items: [] });
    await adminSupportApi.list("REPLIED", "tok");
    expect(call()).toMatchObject({ url: "http://api.test/admin/support?status=REPLIED", method: "GET" });
    fetchMock.mockReset();
    respond({});
    await adminSupportApi.get("Sr12abCD", "tok");
    expect(call()).toMatchObject({ url: "http://api.test/admin/support/Sr12abCD", method: "GET" });
    fetchMock.mockReset();
    respond({});
    await adminSupportApi.reply("Sr12abCD", "Hi", "tok");
    expect(call()).toMatchObject({ url: "http://api.test/admin/support/Sr12abCD/reply", method: "POST", body: { text: "Hi" } });
    fetchMock.mockReset();
    respond({});
    await adminSupportApi.close("Sr12abCD", "tok");
    expect(call()).toMatchObject({ url: "http://api.test/admin/support/Sr12abCD/close", method: "POST" });
  });
});
