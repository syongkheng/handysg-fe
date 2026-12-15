import { act, fireEvent, screen } from "@testing-library/react-native";
import { AccessibilityInfo, StyleSheet } from "react-native";
import { resetReducedMotionForTests } from "@/hooks/useReducedMotion";
import { renderWithTheme } from "@/test/render";
import { Button } from "./Button";
import { EditPencil } from "./EditPencil";
import { IconButton } from "./IconButton";
import { PRESS_SCALE, PRESSED_FILL_OPACITY } from "./pressFeedback";
import { TextLink } from "./TextLink";

afterEach(() => {
  jest.restoreAllMocks();
  resetReducedMotionForTests();
});

/** Holds a finger down on a Pressable (no release), so its `pressed` state is true. */
async function hold(el: Parameters<typeof fireEvent>[0]) {
  const nativeEvent = { touches: [], changedTouches: [], target: 1, timestamp: 0, identifier: 0 };
  await fireEvent(el, "responderGrant", { nativeEvent, persist: () => undefined });
  await act(async () => {});
}

const scaleOf = (el: unknown) => StyleSheet.flatten((el as { props: { style: never } }).props.style).transform;

describe("one press language", () => {
  it.each([
    ["Button", <Button key="b" label="Thing" onPress={jest.fn()} />],
    ["warning Button", <Button key="w" label="Thing" variant="warning" onPress={jest.fn()} />],
    ["danger Button", <Button key="d" label="Thing" variant="danger" onPress={jest.fn()} />],
    ["IconButton", <IconButton key="i" icon="edit" label="Thing" onPress={jest.fn()} />],
    ["TextLink", <TextLink key="t" label="Thing" onPress={jest.fn()} />],
    ["EditPencil", <EditPencil key="e" label="Thing" onPress={jest.fn()} />],
  ])("%s shrinks a little while pressed", async (_n, ui) => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    await renderWithTheme(ui);
    await act(async () => {});
    const el = screen.getByRole("button", { name: "Thing" });
    expect(scaleOf(el)).toBeUndefined();
    await hold(el);
    expect(scaleOf(screen.getByRole("button", { name: "Thing" }))).toEqual([{ scale: PRESS_SCALE }]);
  });

  it("does not scale with reduced motion, but still shows a state", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    await renderWithTheme(<Button label="Thing" variant="danger" onPress={jest.fn()} />);
    await act(async () => {});
    await hold(screen.getByRole("button", { name: "Thing" }));
    const style = StyleSheet.flatten(screen.getByRole("button", { name: "Thing" }).props.style);
    expect(style.transform).toBeUndefined();
    expect(style.opacity).toBe(PRESSED_FILL_OPACITY);
  });
});

describe("Button loading", () => {
  it("keeps the label where it was: the spinner takes no room in the row", async () => {
    await renderWithTheme(<Button label="Log in" loading onPress={jest.fn()} />);
    const spinner = screen.getByTestId("button-spinner");
    expect(StyleSheet.flatten(spinner.props.style).position).toBe("absolute");
  });
});
