import { act, renderHook, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { ApiError } from "@/api/ApiError";
import { handymanApi, type HandymanApplication } from "@/api/handyman";
import { SessionProvider, type Session, type UserType } from "@/auth/SessionProvider";
import { clearHandymanCache, useHandymanApplications } from "./useHandymanApplications";

// Outside a navigator, "focus" is simply "mounted".
jest.mock("expo-router", () => ({ router: {}, useFocusEffect: (effect: () => void | (() => void)) => jest.requireActual("react").useEffect(effect, [effect]) }));
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn() } }));
const load = handymanApi.applications as jest.MockedFunction<typeof handymanApi.applications>;

const session = (publicId: string, type: UserType = "CUSTOMER"): Session => ({ status: "signedIn", user: { publicId, username: publicId, type, ageStatus: "OK" } });
const wrapper =
  (s: Session) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return <SessionProvider initialSession={s}>{children}</SessionProvider>;
  };
const renderFor = (s: Session) => renderHook(() => useHandymanApplications(), { wrapper: wrapper(s) });

const PENDING: HandymanApplication = {
  id: "aZ3kP9qL",
  trade: "PLUMBER",
  licenceType: "PUB",
  realName: "Tan Ah Kow",
  licenceNo: "ABC-123",
  status: "PENDING",
  createdAt: "2026-12-03T09:02:03.004+08:00",
  hasDocument: true,
  rejectReason: null,
  expiresOn: null,
  reviewedAt: null,
  canReapply: false,
  suspended: false,
  suspendReason: null,
};

const LOCKSMITH: HandymanApplication = { ...PENDING, id: "bZ3kP9qL", trade: "LOCKSMITH", licenceType: "NONE", licenceNo: null, hasDocument: false };

beforeEach(() => {
  clearHandymanCache();
  load.mockReset();
});

describe("useHandymanApplications", () => {
  it("goes from loading to the applications", async () => {
    load.mockResolvedValue([PENDING]);
    const { result } = await renderFor(session("user0001"));
    await waitFor(() => expect(result.current).toMatchObject({ status: "done", applications: [PENDING] }));
  });

  it("reports a failure, and loads again on reload", async () => {
    load.mockRejectedValueOnce(new ApiError(0, "network_error", "Can't reach HandySG."));
    const { result } = await renderFor(session("user0001"));
    await waitFor(() => expect(result.current).toMatchObject({ status: "error", message: "Can't reach HandySG." }));
    load.mockResolvedValue([]);
    await act(() => result.current.reload());
    await waitFor(() => expect(result.current).toMatchObject({ status: "done", applications: [] }));
  });

  it("keeps the last known answer while refreshing and if the refresh fails", async () => {
    load.mockResolvedValueOnce([PENDING]);
    const first = await renderFor(session("user0001"));
    await waitFor(() => expect(first.result.current.status).toBe("done"));
    load.mockRejectedValue(new ApiError(0, "network_error", "offline"));
    const second = await renderFor(session("user0001"));
    expect(second.result.current).toMatchObject({ status: "done", applications: [PENDING] });
    await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
    expect(second.result.current).toMatchObject({ status: "done", applications: [PENDING] });
  });

  it("never shows one user's application to another", async () => {
    load.mockResolvedValueOnce([PENDING]);
    const first = await renderFor(session("user0001"));
    await waitFor(() => expect(first.result.current.status).toBe("done"));
    load.mockReturnValue(new Promise(() => {}));
    const other = await renderFor(session("user0002"));
    expect(other.result.current.status).toBe("loading");
  });

  it("shares a saved application, and an older answer arriving late doesn't remove it", async () => {
    load.mockResolvedValueOnce([PENDING]);
    const profile = await renderFor(session("user0001"));
    await waitFor(() => expect(profile.result.current.status).toBe("done"));
    let answer: (a: HandymanApplication[]) => void = () => {};
    load.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const page = await renderFor(session("user0001"));
    await act(() => page.result.current.save(LOCKSMITH));
    expect(profile.result.current).toMatchObject({ status: "done", applications: [PENDING, LOCKSMITH] });
    await act(async () => answer([PENDING]));
    expect(profile.result.current).toMatchObject({ status: "done", applications: [PENDING, LOCKSMITH] });
  });

  it("saving replaces that trade's earlier application and leaves the others", async () => {
    load.mockResolvedValue([{ ...PENDING, status: "REJECTED" }, LOCKSMITH]);
    const { result } = await renderFor(session("user0001"));
    await waitFor(() => expect(result.current.status).toBe("done"));
    await act(() => result.current.save(PENDING));
    expect(result.current).toMatchObject({ status: "done", applications: [LOCKSMITH, PENDING] });
  });

  it("saves a renewal beside its licence, replacing only the trade's earlier renewal", async () => {
    const approved: HandymanApplication = { ...PENDING, status: "APPROVED", canRenew: true };
    const rejected: HandymanApplication = { ...PENDING, id: "rZ3kP9qL", renewal: true, status: "REJECTED", canReapply: true };
    const again: HandymanApplication = { ...PENDING, id: "sZ3kP9qL", renewal: true };
    load.mockResolvedValue([approved, rejected]);
    const { result } = await renderFor(session("user0010"));
    await waitFor(() => expect(result.current.status).toBe("done"));
    await act(() => result.current.save(again));
    expect(result.current).toMatchObject({ applications: [approved, again] });
  });

  it("loads the whole list again when there's nothing to add a saved application to", async () => {
    load.mockReturnValueOnce(new Promise(() => {})).mockResolvedValue([PENDING, LOCKSMITH]);
    const { result } = await renderFor(session("user0001"));
    await act(() => result.current.save(LOCKSMITH));
    await waitFor(() => expect(result.current).toMatchObject({ status: "done", applications: [PENDING, LOCKSMITH] }));
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("a reload arriving after its screen has gone asks for nothing and keeps what's cached", async () => {
    load.mockResolvedValueOnce([PENDING]);
    const page = await renderFor(session("user0001"));
    await waitFor(() => expect(page.result.current.status).toBe("done"));
    const { reload } = page.result.current;
    await page.unmount();
    // What another account's token would now be given.
    load.mockResolvedValue([LOCKSMITH]);
    await act(() => reload());
    expect(load).toHaveBeenCalledTimes(1);
    load.mockReturnValue(new Promise(() => {}));
    const again = await renderFor(session("user0001"));
    expect(again.result.current).toMatchObject({ status: "done", applications: [PENDING] });
  });

  it.each(["succeeds", "fails"])("keeps a failed reload's error when an older request then %s", async (outcome) => {
    load.mockResolvedValueOnce([PENDING]);
    await renderFor(session("user0001"));
    let succeed: (a: HandymanApplication[]) => void = () => {};
    let fail: (e: Error) => void = () => {};
    load.mockReturnValueOnce(
      new Promise((resolve, reject) => {
        succeed = resolve;
        fail = reject;
      }),
    );
    const page = await renderFor(session("user0001"));
    load.mockRejectedValueOnce(new ApiError(0, "network_error", "Can't reach HandySG."));
    await act(async () => page.result.current.reload());
    await waitFor(() => expect(page.result.current).toMatchObject({ status: "error", message: "Can't reach HandySG." }));
    await act(async () => (outcome === "succeeds" ? succeed([PENDING]) : fail(new ApiError(0, "timeout", "Too slow."))));
    expect(page.result.current).toMatchObject({ status: "error", message: "Can't reach HandySG." });
  });

  it("a save arriving after its screen has gone asks for nothing", async () => {
    load.mockReturnValue(new Promise(() => {}));
    const page = await renderFor(session("user0001"));
    const { save } = page.result.current;
    await page.unmount();
    await act(() => save(PENDING));
    expect(load).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["a guest", { status: "guest" } as Session],
    ["a technician account", session("user0003", "TECHNICIAN")],
    ["an admin", session("user0004", "ADMIN")],
  ])("makes no request for %s", async (_who, s) => {
    const { result } = await renderFor(s);
    expect(result.current.status).toBe("loading");
    expect(load).not.toHaveBeenCalled();
  });
});
