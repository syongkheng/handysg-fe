import { fireEvent, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { renderWithTheme } from "@/test/render";
import { size } from "@/theme";
import { TradeTiles } from "./TradeTiles";
import { TRADES } from "./trades";

describe("TradeTiles", () => {
  it("shows every trade as its own full-width card with a one-line blurb", async () => {
    await renderWithTheme(<TradeTiles onSelect={jest.fn()} />);
    expect(screen.getAllByRole("button")).toHaveLength(TRADES.length);
    for (const t of TRADES) {
      expect(screen.getByRole("button", { name: `${t.name}. ${t.blurb}` })).toBeOnTheScreen();
      expect(screen.getByText(t.blurb).props.numberOfLines).toBe(1);
    }
  });

  it("gives each card the same least height, and no card spans or pairs up", async () => {
    await renderWithTheme(<TradeTiles onSelect={jest.fn()} />);
    for (const button of screen.getAllByRole("button")) {
      const style = StyleSheet.flatten(button.props.style);
      expect(style.minHeight).toBe(size.row);
      expect(style.flex).toBeUndefined();
    }
  });

  it("selects the pressed trade", async () => {
    const onSelect = jest.fn();
    await renderWithTheme(<TradeTiles onSelect={onSelect} />);
    await fireEvent.press(screen.getByRole("button", { name: /^Electrician\./ }));
    expect(onSelect).toHaveBeenCalledWith(TRADES.find((t) => t.id === "ELECTRICIAN"));
  });
});
