import { act, screen } from "@testing-library/react-native";
import { AccessibilityInfo, Text } from "react-native";
import { resetReducedMotionForTests } from "@/hooks/useReducedMotion";
import { renderWithTheme } from "@/test/render";
import { space } from "@/theme";
import { StepTransition, stepOffset } from "./StepTransition";

afterEach(() => {
  jest.restoreAllMocks();
  resetReducedMotionForTests();
});

describe("stepOffset", () => {
  it("starts from the right going forward and the left going back", () => {
    expect(stepOffset("forward", false)).toBe(space[6]);
    expect(stepOffset("back", false)).toBe(-space[6]);
  });

  it("doesn't slide at all with reduced motion", () => {
    expect(stepOffset("forward", true)).toBe(0);
    expect(stepOffset("back", true)).toBe(0);
  });
});

describe("StepTransition", () => {
  it.each([false, true])("shows its step (reduced motion: %s)", async (reduced) => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(reduced);
    await renderWithTheme(
      <StepTransition direction="forward">
        <Text>One</Text>
      </StepTransition>,
    );
    await act(async () => {});
    expect(screen.getByText("One")).toBeOnTheScreen();
  });
});
