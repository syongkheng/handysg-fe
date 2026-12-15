import { act, renderHook, screen } from "@testing-library/react-native";
import { AccessibilityInfo, Animated, StyleSheet, Text } from "react-native";
import { resetReducedMotionForTests, useReducedMotion } from "@/hooks/useReducedMotion";
import { renderWithTheme } from "@/test/render";
import { FADE_IN_MS, FadeIn } from "./FadeIn";

afterEach(() => {
  jest.restoreAllMocks();
  resetReducedMotionForTests();
});

describe("FadeIn", () => {
  it("fades its children in over a short time, with opacity only", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    const timing = jest.spyOn(Animated, "timing");
    await renderWithTheme(
      <FadeIn>
        <Text>Jobs</Text>
      </FadeIn>,
    );
    await act(async () => {});
    expect(screen.getByText("Jobs")).toBeOnTheScreen();
    expect(timing).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ toValue: 1, duration: FADE_IN_MS, useNativeDriver: true }));
    expect(FADE_IN_MS).toBeLessThanOrEqual(200);
  });

  it("shows at once with reduced motion: no animation", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    // The phone's setting is read once, asynchronously, when the app starts: let that finish first.
    await renderHook(() => useReducedMotion());
    await act(async () => {});
    const timing = jest.spyOn(Animated, "timing");
    await renderWithTheme(
      <FadeIn>
        <Text>Jobs</Text>
      </FadeIn>,
    );
    await act(async () => {});
    expect(timing).not.toHaveBeenCalled();
    const parent = screen.getByText("Jobs").parent;
    expect(StyleSheet.flatten(parent?.props.style).opacity).toBe(1);
  });
});
