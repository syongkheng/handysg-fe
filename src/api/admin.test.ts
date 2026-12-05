import { adminApi, adminErrorMessage, documentUrl, isAccessRefused, reasonError } from "./admin";
import { ApiError, CLIENT_ERROR } from "./ApiError";

const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

const respond = (status: number, body: unknown) =>
  fetchMock.mockResolvedValueOnce({ ok: status >= 200 && status < 300, status, json: async () => body });
const ok = (data: unknown) => respond(200, { code: 200, status: "OK", data });

describe("adminApi", () => {
  it.each([
    ["applications", () => adminApi.applications("EXPIRED", "t1"), "GET", "/admin/handyman/applications?status=EXPIRED", undefined],
    ["application", () => adminApi.application("Ap12abCD", "t1"), "GET", "/admin/handyman/applications/Ap12abCD", undefined],
    ["approve", () => adminApi.approve("Ap12abCD", "t1"), "POST", "/admin/handyman/applications/Ap12abCD/approve", undefined],
    ["approve with the name checked", () => adminApi.approve("Ap12abCD", "t1", true), "POST", "/admin/handyman/applications/Ap12abCD/approve", JSON.stringify({ nameMatchesLicence: true })],
    ["reject", () => adminApi.reject("Ap12abCD", "Blurry", "t1"), "POST", "/admin/handyman/applications/Ap12abCD/reject", '{"reason":"Blurry"}'],
  ])("%s calls the right endpoint with the token and returns the data", async (_name, call, method, path, body) => {
    ok({ id: "x" });
    await expect(call()).resolves.toEqual({ id: "x" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`http://api.test${path}`);
    expect(init.method).toBe(method);
    expect(init.headers.Authorization).toBe("Bearer t1");
    expect(init.body).toBe(body);
  });

  it("keeps an id from becoming another path", async () => {
    ok({});
    await adminApi.application("../x?y", "t1");
    expect(fetchMock.mock.calls[0][0]).toBe("http://api.test/admin/handyman/applications/..%2Fx%3Fy");
  });
});

describe("documentUrl", () => {
  it.each([
    ["/files/abc.def", "http://api.test/files/abc.def"],
    ["files/abc.def", "http://api.test/files/abc.def"],
    ["https://files.example/x?sig=1", "https://files.example/x?sig=1"],
    ["javascript:alert(1)", "http://api.test/javascript:alert(1)"],
  ])("turns %p into %p", (url, full) => {
    expect(documentUrl(url)).toBe(full);
  });
});

describe("admin errors", () => {
  const error = (status: number, code: string, message = "From the server", field?: string, type?: string) => new ApiError(status, code, message, field, type);

  it.each([
    [error(403, "forbidden_access", "Forbidden"), "Your account doesn’t have admin access"],
    [error(403, "account_suspended", "This account has been suspended. Please contact support."), "This account has been suspended. Please contact support."],
    [error(409, "conflict", "This application is no longer pending"), "This application is no longer pending"],
    [error(503, "storage_unavailable"), "Licence files can’t be reached right now. Try again later."],
    [error(429, "too_many_requests"), "Too many attempts. Wait a few minutes and try again."],
    [error(0, CLIENT_ERROR.timeout), "HandySG is taking too long to respond. Try again."],
    [new Error("boom"), "Something went wrong. Try again."],
  ])("explains %p", (e, message) => {
    expect(adminErrorMessage(e)).toBe(message);
  });

  it("treats every 403 as refused access, and nothing else", () => {
    expect(isAccessRefused(error(403, "forbidden_access"))).toBe(true);
    expect(isAccessRefused(error(403, "account_suspended"))).toBe(true);
    expect(isAccessRefused(error(401, "unauthorized_access"))).toBe(false);
    expect(isAccessRefused(new Error("boom"))).toBe(false);
  });

  it.each([
    ["mandatory", "Enter a reason."],
    ["length", "Keep the reason to 500 characters or fewer."],
    ["format", "That reason can’t be used. Change it and try again."],
  ])("words a '%s' problem with the reason", (type, message) => {
    expect(reasonError(error(400, "invalid_request_reason", "x", "reason", type))).toBe(message);
  });

  it("leaves other failures alone", () => {
    expect(reasonError(error(400, "invalid_request_id", "x", "id", "format"))).toBeUndefined();
    expect(reasonError(new Error("boom"))).toBeUndefined();
  });
});
