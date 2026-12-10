import { notificationsApi } from "./notifications";

// The real thing: the global stub in jest.setup.ts is for every other test.
jest.unmock("@/api/notifications");

const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

const respond = (data: unknown) => fetchMock.mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ code: 200, status: "x", data }) });
const job = { id: "Nt000001", type: "QUOTE_SENT", jobId: "Jb12abCD", trade: "PLUMBER", side: "CUSTOMER", by: "HANDYMAN", reasonCode: null, at: "2026-11-22T11:48:00+08:00", read: false };
const licence = { kind: "LICENCE", id: "Nt000002", type: "APPROVED", trade: "PLUMBER", at: "2026-12-04T10:00:00+08:00", read: false };

describe("notificationsApi", () => {
  it("list: always asks for licence notices, and keeps both kinds", async () => {
    respond({ unread: 2, items: [{ ...job, kind: "JOB" }, licence] });
    const r = await notificationsApi.list("tok");
    expect(fetchMock.mock.calls[0][0]).toBe("http://api.test/notifications?include=licence");
    expect(r.unread).toBe(2);
    expect(r.items.map((n) => n.kind)).toEqual(["JOB", "LICENCE"]);
    expect(r.items[1]).toEqual(licence);
  });

  it("list: an older server's items, with no kind, are job notices", async () => {
    respond({ unread: 1, items: [job] });
    const r = await notificationsApi.list("tok");
    expect(r.items).toEqual([{ ...job, kind: "JOB" }]);
  });

  it("markRead: sends the flag, with or without ids", async () => {
    respond({ unread: 0 });
    await notificationsApi.markRead(["Nt000002"], "tok");
    expect(fetchMock.mock.calls[0][0]).toBe("http://api.test/notifications/read?include=licence");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ ids: ["Nt000002"] });
    respond({ unread: 0 });
    await notificationsApi.markRead(undefined, "tok");
    expect(fetchMock.mock.calls[1][0]).toBe("http://api.test/notifications/read?include=licence");
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({});
  });
});
