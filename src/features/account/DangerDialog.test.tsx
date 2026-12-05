import { act, fireEvent, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { renderWithTheme } from "@/test/render";
import { ThemeProvider } from "@/theme";
import { color } from "@/theme/tokens.generated";
import { DangerDialog } from "./DangerDialog";

const props = (over: Partial<Parameters<typeof DangerDialog>[0]> = {}) => ({
  visible: true,
  title: "Are you sure?",
  message: "This can't be undone.",
  confirmLabel: "Yes, continue",
  onConfirm: jest.fn(),
  onCancel: jest.fn(),
  ...over,
});

describe("DangerDialog", () => {
  it("shows the title, message and both buttons when visible", async () => {
    await renderWithTheme(<DangerDialog {...props()} />);
    expect(screen.getByRole("header", { name: "Are you sure?" })).toBeOnTheScreen();
    expect(screen.getByText("This can't be undone.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Yes, continue" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeOnTheScreen();
  });

  it("renders nothing when not visible", async () => {
    await renderWithTheme(<DangerDialog {...props({ visible: false })} />);
    expect(screen.queryByText("Are you sure?")).toBeNull();
  });

  it("calls onConfirm from the red button and onCancel from Cancel", async () => {
    const p = props();
    await renderWithTheme(<DangerDialog {...p} />);
    await fireEvent.press(screen.getByRole("button", { name: "Yes, continue" }));
    expect(p.onConfirm).toHaveBeenCalledTimes(1);
    expect(p.onCancel).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole("button", { name: "Cancel" }));
    expect(p.onCancel).toHaveBeenCalledTimes(1);
    expect(p.onConfirm).toHaveBeenCalledTimes(1);
  });

  it("uses a custom label for the safe choice", async () => {
    const p = props({ confirmLabel: "Cancel job", cancelLabel: "Keep job" });
    await renderWithTheme(<DangerDialog {...p} />);
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Keep job" }));
    expect(p.onCancel).toHaveBeenCalledTimes(1);
    expect(p.onConfirm).not.toHaveBeenCalled();
  });

  it("cancels when the scrim behind the card is tapped, but not when the card itself is", async () => {
    const p = props();
    await renderWithTheme(<DangerDialog {...p} />);
    await fireEvent.press(screen.getByRole("alert"));
    expect(p.onCancel).not.toHaveBeenCalled();
    // The scrim is the outermost element labelled "Cancel" (the Cancel button is inside the card).
    await fireEvent.press(screen.getAllByLabelText("Cancel")[0]);
    expect(p.onCancel).toHaveBeenCalledTimes(1);
    expect(p.onConfirm).not.toHaveBeenCalled();
  });

  it("the scrim is labelled with the custom safe-choice label, and tapping it cancels", async () => {
    const p = props({ confirmLabel: "Cancel job", cancelLabel: "Keep job" });
    await renderWithTheme(<DangerDialog {...p} />);
    expect(screen.queryByLabelText("Cancel")).toBeNull();
    const keep = screen.getAllByLabelText("Keep job");
    expect(keep).toHaveLength(2); // the scrim and the button
    await fireEvent.press(keep[0]);
    expect(p.onCancel).toHaveBeenCalledTimes(1);
    expect(p.onConfirm).not.toHaveBeenCalled();
  });

  const fill = (name: string) => StyleSheet.flatten(screen.getByRole("button", { name }).props.style).backgroundColor;

  it("by default (danger tone) the confirm button is red", async () => {
    await renderWithTheme(<DangerDialog {...props()} />);
    expect(fill("Yes, continue")).toBe(color.light.danger);
  });

  it.each([
    ["light", "light" as const],
    ["dark", "dark" as const],
  ])("tone 'warning' makes the confirm button amber (warning variant) in %s mode, and still confirms", async (_n, preference) => {
    const p = props({ tone: "warning", confirmLabel: "Cancel job", cancelLabel: "Keep job" });
    await renderWithTheme(<DangerDialog {...p} />, { preference });
    expect(fill("Cancel job")).toBe(color[preference].warning);
    expect(fill("Cancel job")).not.toBe(color[preference].danger);
    expect(fill("Keep job")).toBe(color[preference].surface);
    await fireEvent.press(screen.getByRole("button", { name: "Cancel job" }));
    expect(p.onConfirm).toHaveBeenCalledTimes(1);
  });

  it.each(["light", "dark"] as const)("tone 'primary' makes the confirm button blue in %s mode, and still confirms", async (preference) => {
    const p = props({ tone: "primary", confirmLabel: "Approve" });
    await renderWithTheme(<DangerDialog {...p} />, { preference });
    expect(fill("Approve")).toBe(color[preference].primary);
    expect(fill("Cancel")).toBe(color[preference].surface);
    await fireEvent.press(screen.getByRole("button", { name: "Approve" }));
    expect(p.onConfirm).toHaveBeenCalledTimes(1);
  });

  describe("with armDelayMs", () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());
    const confirm = () => screen.getByRole("button", { name: "Yes, continue" });
    const wait = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));

    it("ignores the confirm button until armed, announced as disabled but looking the same", async () => {
      const p = props({ armDelayMs: 500 });
      await renderWithTheme(<DangerDialog {...p} />);
      const before = StyleSheet.flatten(confirm().props.style);
      expect(confirm()).toBeDisabled();
      expect(before.opacity).toBe(1);
      await fireEvent.press(confirm());
      await wait(499);
      await fireEvent.press(confirm());
      expect(p.onConfirm).not.toHaveBeenCalled();
      await wait(1);
      expect(confirm()).toBeEnabled();
      expect(StyleSheet.flatten(confirm().props.style)).toEqual(before);
      await fireEvent.press(confirm());
      expect(p.onConfirm).toHaveBeenCalledTimes(1);
    });

    it("lets Cancel and the scrim work at once", async () => {
      const p = props({ armDelayMs: 500 });
      await renderWithTheme(<DangerDialog {...p} />);
      expect(screen.getByRole("button", { name: "Cancel" })).toBeEnabled();
      await fireEvent.press(screen.getByRole("button", { name: "Cancel" }));
      await fireEvent.press(screen.getAllByLabelText("Cancel")[0]);
      expect(p.onCancel).toHaveBeenCalledTimes(2);
    });

    it("starts the wait again on every opening, and leaves no timer behind", async () => {
      const set = jest.spyOn(globalThis, "setTimeout");
      const clear = jest.spyOn(globalThis, "clearTimeout");
      /** Whether the newest arming timer has been cleared. */
      const cleared = () => {
        const i = set.mock.calls.findLastIndex(([, ms]) => ms === 500);
        return clear.mock.calls.some(([id]) => id === set.mock.results[i].value);
      };
      const p = props({ armDelayMs: 500 });
      const view = await renderWithTheme(<DangerDialog {...p} />);
      const show = (visible: boolean) =>
        view.rerender(
          <ThemeProvider initialPreference="light">
            <DangerDialog {...p} visible={visible} />
          </ThemeProvider>,
        );
      await wait(500);
      expect(confirm()).toBeEnabled();
      await show(false);
      await show(true);
      expect(confirm()).toBeDisabled();
      // Closed part way through: what's left of that wait doesn't count towards the next one.
      await wait(300);
      expect(cleared()).toBe(false);
      await show(false);
      expect(cleared()).toBe(true);
      await show(true);
      await wait(300);
      expect(confirm()).toBeDisabled();
      await wait(200);
      expect(confirm()).toBeEnabled();
      await show(false);
      await show(true);
      expect(cleared()).toBe(false);
      await view.unmount();
      expect(cleared()).toBe(true);
      set.mockRestore();
      clear.mockRestore();
    });

    it("is off unless asked for", async () => {
      await renderWithTheme(<DangerDialog {...props()} />);
      expect(confirm()).toBeEnabled();
    });
  });
});
