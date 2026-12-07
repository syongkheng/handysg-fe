import { handymanLocationApi, jobLocationApi } from "./location";

jest.unmock("@/api/location");

const reply = (data: unknown) => Promise.resolve({ ok: true, status: 200, json: async () => ({ code: 200, status: "x", data }) });
const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

describe("location api", () => {
  it("puts a ping for the job with the token", async () => {
    fetchMock.mockReturnValue(reply({ accepted: true }));
    const ping = { sharing: true as const, lat: 1.3, lng: 103.8, accuracyM: 12, recordedAt: "2026-12-07T10:00:00.000Z" };
    await expect(handymanLocationApi.send("Jb12abCD", ping, "tok")).resolves.toEqual({ accepted: true });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://api.test/handyman/jobs/Jb12abCD/location");
    expect(init.method).toBe("PUT");
    expect(init.headers.Authorization).toBe("Bearer tok");
    expect(JSON.parse(init.body)).toEqual(ping);
  });

  it("puts `sharing: false` as it is", async () => {
    fetchMock.mockReturnValue(reply({ accepted: true }));
    await handymanLocationApi.send("Jb12abCD", { sharing: false }, "tok");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ sharing: false });
  });

  it("gets where the handyman is", async () => {
    fetchMock.mockReturnValue(reply({ state: "LIVE", lat: 1.3, lng: 103.8, accuracyM: 8, ageSeconds: 2 }));
    await expect(jobLocationApi.get("Jb12abCD", "tok")).resolves.toMatchObject({ state: "LIVE", ageSeconds: 2 });
    expect(fetchMock.mock.calls[0][0]).toBe("http://api.test/jobs/Jb12abCD/location");
    expect(fetchMock.mock.calls[0][1].method).toBe("GET");
  });
});
