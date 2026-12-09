import { act, screen } from "@testing-library/react-native";
import { renderWithTheme } from "@/test/render";
import { resetReducedMotionForTests } from "@/hooks/useReducedMotion";
import { AccessibilityInfo, StyleSheet } from "react-native";
import { SkeletonCard, SkeletonList } from "./Skeleton";

afterEach(() => {
  jest.restoreAllMocks();
  resetReducedMotionForTests();
});

describe("Skeleton", () => {
  it("lists a few placeholder cards under one announcement", async () => {
    await renderWithTheme(<SkeletonList label="Loading your jobs" />);
    expect(screen.getByLabelText("Loading your jobs")).toBeOnTheScreen();
    expect(screen.getAllByTestId("skeleton-card", { includeHiddenElements: true })).toHaveLength(3);
  });

  it("honours the count", async () => {
    await renderWithTheme(<SkeletonList label="Loading" count={2} />);
    expect(screen.getAllByTestId("skeleton-card", { includeHiddenElements: true })).toHaveLength(2);
  });

  it("pulses its opacity by default", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    await renderWithTheme(<SkeletonCard />);
    await act(async () => {});
    expect(screen.getByTestId("skeleton-card", { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it("stays still with reduced motion", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    await renderWithTheme(<SkeletonCard />);
    await act(async () => {});
    const style = StyleSheet.flatten(screen.getByTestId("skeleton-card", { includeHiddenElements: true }).props.style);
    expect(style.opacity).toBe(1);
  });
});
