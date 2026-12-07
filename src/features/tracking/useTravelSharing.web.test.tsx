import { renderHook } from "@testing-library/react-native";
import { declineSharing } from "./sharing";
import { useTravelSharing } from "./useTravelSharing";

jest.mock("./nativeLocation", () => ({
  isSharingSupported: false,
  checkPermission: jest.fn(),
  requestPermission: jest.fn(),
  startUpdates: jest.fn(),
  stopUpdates: jest.fn(),
}));
jest.mock("./sharing", () => {
  const idle = { jobId: null, mode: null };
  return {
    declineSharing: jest.fn(async () => {}),
    getSharing: () => idle,
    isSharing: () => false,
    startSharing: jest.fn(),
    stopSharing: jest.fn(),
    subscribeSharing: () => () => {},
  };
});

describe("set-off on the web (no location sharing)", () => {
  beforeEach(() => jest.clearAllMocks());
  it("sends the set-off, then tells the customer the handyman isn't sharing", async () => {
    const order: string[] = [];
    (declineSharing as jest.Mock).mockImplementation(
      async () => void order.push("decline"),
    );
    const { result } = await renderHook(() =>
      useTravelSharing("Jb1", { status: "ACCEPTED", visitStatus: "NONE" }),
    );
    await result.current.setOff(async () => void order.push("send"));
    expect(order).toEqual(["send", "decline"]);
    expect(declineSharing).toHaveBeenCalledWith("Jb1");
  });

  it("a failed set-off tells nobody anything", async () => {
    const { result } = await renderHook(() =>
      useTravelSharing("Jb1", { status: "ACCEPTED", visitStatus: "NONE" }),
    );
    await expect(
      result.current.setOff(async () => Promise.reject(new Error("no"))),
    ).rejects.toThrow("no");
    expect(declineSharing).not.toHaveBeenCalled();
  });
});
