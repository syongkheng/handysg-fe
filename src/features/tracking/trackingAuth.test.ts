import { ApiError } from "@/api/ApiError";
import { authApi } from "@/api/auth";
import { tokenStore } from "@/auth/tokenStore";
import { bindLiveSession, forgetSharingSession, getSharingToken } from "./trackingAuth";

jest.mock("@/api/auth", () => ({ authApi: { refresh: jest.fn() } }));
const refresh = authApi.refresh as jest.Mock;

beforeEach(async () => {
  jest.clearAllMocks();
  bindLiveSession(null);
  forgetSharingSession();
  await tokenStore.clear();
});

describe("getSharingToken", () => {
  it("uses the running session's token, and null once signed out", async () => {
    let token: string | null = "live-1";
    bindLiveSession(() => token);
    await expect(getSharingToken()).resolves.toBe("live-1");
    token = null;
    await expect(getSharingToken()).resolves.toBeNull();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("started by the system with no session: signs in with the saved token, keeps the new one, and reuses the answer", async () => {
    await tokenStore.set("saved");
    refresh.mockResolvedValue({ accessToken: "a-2", refreshToken: "r-2" });
    await expect(getSharingToken()).resolves.toBe("a-2");
    await expect(getSharingToken()).resolves.toBe("a-2");
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledWith("saved");
    expect(tokenStore.set).toHaveBeenLastCalledWith("r-2");
  });

  it("with nothing saved: no session", async () => {
    await expect(getSharingToken()).resolves.toBeNull();
  });

  it("refused (signed out elsewhere): no session; offline: can't tell, so it throws and the ping is dropped", async () => {
    await tokenStore.set("saved");
    refresh.mockRejectedValueOnce(new ApiError(401, "invalid_token", "No."));
    await expect(getSharingToken()).resolves.toBeNull();
    refresh.mockRejectedValueOnce(new ApiError(0, "network_error", "Offline."));
    await expect(getSharingToken()).rejects.toThrow("Offline.");
  });
});
