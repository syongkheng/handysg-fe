import { act, renderHook } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";
import { resetReducedMotionForTests, useReducedMotion } from "./useReducedMotion";

let onChange: ((value: boolean) => void) | undefined;

function phone(initial: boolean) {
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(initial);
  jest.spyOn(AccessibilityInfo, "addEventListener").mockImplementation(((_: string, handler: (v: boolean) => void) => {
    onChange = handler;
    return { remove: jest.fn() };
  }) as never);
}

beforeEach(() => {
  resetReducedMotionForTests();
  onChange = undefined;
});
afterEach(() => jest.restoreAllMocks());

describe("useReducedMotion", () => {
  it("is off when the phone has not asked for less motion", async () => {
    phone(false);
    const { result } = await renderHook(() => useReducedMotion());
    await act(async () => {});
    expect(result.current).toBe(false);
  });

  it("is on when the phone asked for less motion", async () => {
    phone(true);
    const { result } = await renderHook(() => useReducedMotion());
    await act(async () => {});
    expect(result.current).toBe(true);
  });

  it("follows the setting while the app is open", async () => {
    phone(false);
    const { result } = await renderHook(() => useReducedMotion());
    await act(async () => {});
    await act(async () => onChange?.(true));
    expect(result.current).toBe(true);
    await act(async () => onChange?.(false));
    expect(result.current).toBe(false);
  });
});
