import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { renderWithTheme } from "@/test/render";
import { size, ThemeProvider } from "@/theme";
import { FilterChips } from "./FilterChips";

const OPTIONS = [
  { value: "a", label: "Available" },
  { value: "b", label: "My work" },
];

describe("FilterChips", () => {
  it("is a radio group with the chosen segment checked", async () => {
    await renderWithTheme(<FilterChips label="Which jobs" options={OPTIONS} value="b" onChange={jest.fn()} />);
    expect(screen.getByLabelText("Which jobs")).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "My work" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Available" })).not.toBeChecked();
  });

  it("reports the pressed option", async () => {
    const onChange = jest.fn();
    await renderWithTheme(<FilterChips label="Which jobs" options={OPTIONS} value="a" onChange={onChange} />);
    await fireEvent.press(screen.getByRole("radio", { name: "My work" }));
    expect(onChange).toHaveBeenCalledWith("b");
  });

  it("keeps every segment the same size and frame whether chosen or not, so choosing moves nothing", async () => {
    const chips = (value: string) => (
      <ThemeProvider initialPreference="light">
        <FilterChips label="Which jobs" options={OPTIONS} value={value} onChange={jest.fn()} />
      </ThemeProvider>
    );
    const { rerender } = await render(chips("a"));
    const frame = () => screen.getAllByRole("radio").map((r) => {
      const s = StyleSheet.flatten(r.props.style);
      return [s.minHeight, s.borderLeftWidth, s.paddingHorizontal, s.borderWidth];
    });
    const before = frame();
    expect(before.every(([h]) => h === size.tapTarget)).toBe(true);
    await rerender(chips("b"));
    expect(frame()).toEqual(before);
  });

  it("ignores presses while disabled", async () => {
    const onChange = jest.fn();
    await renderWithTheme(<FilterChips label="Which jobs" options={OPTIONS} value="a" onChange={onChange} disabled />);
    await fireEvent.press(screen.getByRole("radio", { name: "My work" }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("does not scroll with four options or fewer", async () => {
    await renderWithTheme(<FilterChips label="Which jobs" options={OPTIONS} value="a" onChange={jest.fn()} />);
    expect(JSON.stringify(screen.toJSON())).not.toContain("RCTScrollView");
  });

  it("scrolls sideways when there are more than four options", async () => {
    const many = ["One", "Two", "Three", "Four", "Five"].map((l) => ({ value: l, label: l }));
    await renderWithTheme(<FilterChips label="Many" options={many} value="One" onChange={jest.fn()} />);
    expect(JSON.stringify(screen.toJSON())).toContain("RCTScrollView");
  });
});
