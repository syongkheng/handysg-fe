import { ApiError, CLIENT_ERROR } from "./ApiError";
import { UPLOAD_TIMEOUT_MS } from "./client";
import { handymanApi } from "./handyman";

const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

const respond = (status: number, body: unknown) =>
  fetchMock.mockResolvedValueOnce({ ok: status >= 200 && status < 300, status, json: async () => body });

// Records what the form is given: jest's FormData (Node's) would turn a stand-in file into text.
const append = jest.fn();
class FakeFormData {
  append = append;
}
const RealFormData = globalThis.FormData;
beforeEach(() => {
  append.mockReset();
  globalThis.FormData = FakeFormData as unknown as typeof FormData;
});
afterAll(() => {
  globalThis.FormData = RealFormData;
});

const licenceFile = { name: "licence.pdf", type: "application/pdf" } as unknown as Blob;

describe("handymanApi", () => {
  it("loads the signed-in user's applications, which may be none", async () => {
    respond(200, { code: 200, status: "Ok", data: [] });
    await expect(handymanApi.applications("token-1")).resolves.toEqual([]);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://api.test/handyman/applications");
    expect(init.method).toBe("GET");
    expect(init.headers).toMatchObject({ Authorization: "Bearer token-1" });
  });

  it("applies as a locksmith with JSON: the trade and name only", async () => {
    respond(201, { data: { id: "aZ3kP9qL" } });
    await handymanApi.apply({ trade: "LOCKSMITH", realName: "Tan Ah Kow" }, "token-1");
    const [, init] = fetchMock.mock.calls[0];
    expect(init.method).toBe("POST");
    expect(init.body).toBe(JSON.stringify({ trade: "LOCKSMITH", realName: "Tan Ah Kow" }));
    expect(init.headers["Content-Type"]).toBe("application/json");
  });

  it("applies as a plumber with multipart: the four fields, the file object itself, and no Content-Type of our own", async () => {
    respond(201, { data: { id: "aZ3kP9qL" } });
    await handymanApi.apply({ trade: "PLUMBER", realName: "Tan Ah Kow", licenceNo: "ABC-123", licenceFile }, "token-1");
    const [, init] = fetchMock.mock.calls[0];
    expect(init.body).toBeInstanceOf(FakeFormData);
    expect(append.mock.calls).toEqual([
      ["trade", "PLUMBER"],
      ["realName", "Tan Ah Kow"],
      ["licenceNo", "ABC-123"],
      ["licenceFile", licenceFile],
    ]);
    expect(append.mock.calls[3][1]).toBe(licenceFile);
    expect(init.headers).toEqual({ Accept: "application/json", Authorization: "Bearer token-1" });
  });

  it("gives an upload a minute before timing out", async () => {
    jest.useFakeTimers();
    try {
      fetchMock.mockImplementationOnce(
        (_url, init: RequestInit) => new Promise((_resolve, reject) => init.signal?.addEventListener("abort", () => reject(new Error("aborted")))),
      );
      let error: ApiError | undefined;
      const done = handymanApi.apply({ trade: "ELECTRICIAN", realName: "Tan Ah Kow", licenceNo: "ABC", licenceFile }, "token-1").catch((e) => {
        error = e;
      });
      await jest.advanceTimersByTimeAsync(UPLOAD_TIMEOUT_MS - 1);
      expect(error).toBeUndefined();
      await jest.advanceTimersByTimeAsync(1);
      await done;
      expect(error?.code).toBe(CLIENT_ERROR.timeout);
      expect(UPLOAD_TIMEOUT_MS).toBe(60_000);
    } finally {
      jest.useRealTimers();
    }
  });

  it("keeps the field and the kind of problem from a validation error", async () => {
    respond(400, { data: { code: "invalid_request_licenceFile", message: "Invalid length - licenceFile", fieldName: "licenceFile", typeOfError: "length" } });
    await expect(handymanApi.apply({ trade: "PLUMBER", realName: "Tan Ah Kow", licenceNo: "A", licenceFile }, "t")).rejects.toMatchObject({
      httpStatus: 400,
      code: "invalid_request_licenceFile",
      fieldName: "licenceFile",
      typeOfError: "length",
    });
  });
});

describe("handymanApi earnings and summary", () => {
  it("loads earnings and the profile summary with the access token", async () => {
    const earnings = { currency: "SGD", thisWeekCents: 0, thisMonthCents: 0, allTimeCents: 0, jobsThisWeek: 0, jobsThisMonth: 0, jobsTotal: 0, items: [] };
    respond(200, { code: 200, status: "Ok", data: earnings });
    await expect(handymanApi.earnings("token-1")).resolves.toEqual(earnings);
    expect(fetchMock.mock.calls[0][0]).toBe("http://api.test/handyman/earnings");
    expect(fetchMock.mock.calls[0][1].headers).toMatchObject({ Authorization: "Bearer token-1" });

    const summary = { jobsCompleted: 2, rating: { average: 4.5, count: 2 }, licences: [] };
    respond(200, { code: 200, status: "Ok", data: summary });
    await expect(handymanApi.summary("token-1")).resolves.toEqual(summary);
    expect(fetchMock.mock.calls[1][0]).toBe("http://api.test/handyman/summary");
  });
});
