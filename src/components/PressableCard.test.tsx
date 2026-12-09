import { act, fireEvent, renderHook, screen } from "@testing-library/react-native";
import { AccessibilityInfo, StyleSheet, Text } from "react-native";
import { resetReducedMotionForTests } from "@/hooks/useReducedMotion";
import { renderWithTheme } from "@/test/render";
import { size } from "@/theme";
import { PressableCard } from "./PressableCard";
import { PRESS_SCALE, usePressScale } from "./pressFeedback";

afterEach(() => {
  jest.restoreAllMocks();
  resetReducedMotionForTests();
});

const card = () => screen.getByRole("button", { name: "Card" });

describe("PressableCard", () => {
  it("is at least a row tall and opens on press", async () => {
    const onPress = jest.fn();
    await renderWithTheme(
      <PressableCard accessibilityRole="button" accessibilityLabel="Card" onPress={onPress}>
        <Text>Hi</Text>
      </PressableCard>,
    );
    expect(StyleSheet.flatten(card().props.style).minHeight).toBe(size.row);
    await fireEvent.press(card());
    expect(onPress).toHaveBeenCalled();
  });

});

describe("usePressScale", () => {
  it("shrinks a little while pressed", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    const { result } = await renderHook(() => usePressScale());
    await act(async () => {});
    expect(result.current(false)).toBeUndefined();
    expect(result.current(true)).toEqual({ transform: [{ scale: PRESS_SCALE }] });
  });

  it("does nothing with reduced motion: only the colour changes", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    const { result } = await renderHook(() => usePressScale());
    await act(async () => {});
    expect(result.current(true)).toBeUndefined();
  });
});
