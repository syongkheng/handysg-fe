import { act, renderHook, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { ApiError } from "@/api/ApiError";
import { handymanApi, type HandymanApplication } from "@/api/handyman";
import { SessionProvider, type Session, type UserType } from "@/auth/SessionProvider";
import { clearHandymanCache, useHandymanApplication } from "./useHandymanApplication";

// Outside a navigator, "focus" is simply "mounted".
jest.mock("expo-router", () => ({ router: {}, useFocusEffect: (effect: () => void | (() => void)) => jest.requireActual("react").useEffect(effect, [effect]) }));
jest.mock("@/api/handyman", () => ({ handymanApi: { application: jest.fn(), apply: jest.fn() } }));
const load = handymanApi.application as jest.MockedFunction<typeof handymanApi.application>;

const session = (publicId: string, type: UserType = "CUSTOMER"): Session => ({ status: "signedIn", user: { publicId, username: publicId, type } });
const wrapper =
  (s: Session) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return <SessionProvider initialSession={s}>{children}</SessionProvider>;
  };
const renderFor = (s: Session) => renderHook(() => useHandymanApplication(), { wrapper: wrapper(s) });

const PENDING: HandymanApplication = {
  id: "aZ3kP9qL",
  trade: "PLUMBER",
  licenceType: "PUB",
  licenceNo: "ABC-123",
  status: "PENDING",
  createdAt: "2026-12-03T09:02:03.004+08:00",
  hasDocument: true,
  rejectReason: null,
  reviewedAt: null,
  canReapply: false,
};

beforeEach(() => {
  clearHandymanCache();
  load.mockReset();
});

describe("useHandymanApplication", () => {
  it("goes from loading to the application", async () => {
    load.mockResolvedValue(PENDING);
    const { result } = await renderFor(session("user0001"));
    await waitFor(() => expect(result.current).toMatchObject({ status: "done", application: PENDING }));
  });

  it("reports a failure, and loads again on reload", async () => {
    load.mockRejectedValueOnce(new ApiError(0, "network_error", "Can't reach HandySG."));
    const { result } = await renderFor(session("user0001"));
    await waitFor(() => expect(result.current).toMatchObject({ status: "error", message: "Can't reach HandySG." }));
    load.mockResolvedValue(null);
    await act(() => result.current.reload());
    await waitFor(() => expect(result.current).toMatchObject({ status: "done", application: null }));
  });

  it("keeps the last known answer while refreshing and if the refresh fails", async () => {
    load.mockResolvedValueOnce(PENDING);
    const first = await renderFor(session("user0001"));
    await waitFor(() => expect(first.result.current.status).toBe("done"));
    load.mockRejectedValue(new ApiError(0, "network_error", "offline"));
    const second = await renderFor(session("user0001"));
    expect(second.result.current).toMatchObject({ status: "done", application: PENDING });
    await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
    expect(second.result.current).toMatchObject({ status: "done", application: PENDING });
  });

  it("never shows one user's application to another", async () => {
    load.mockResolvedValueOnce(PENDING);
    const first = await renderFor(session("user0001"));
    await waitFor(() => expect(first.result.current.status).toBe("done"));
    load.mockReturnValue(new Promise(() => {}));
    const other = await renderFor(session("user0002"));
    expect(other.result.current.status).toBe("loading");
  });

  it("shares a saved application, and an older answer arriving late doesn't replace it", async () => {
    let answer: (a: HandymanApplication | null) => void = () => {};
    load.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const profile = await renderFor(session("user0001"));
    const page = await renderFor(session("user0001"));
    await act(() => page.result.current.save(PENDING));
    expect(profile.result.current).toMatchObject({ status: "done", application: PENDING });
    await act(async () => answer(null));
    expect(profile.result.current).toMatchObject({ status: "done", application: PENDING });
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
